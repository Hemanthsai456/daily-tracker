import * as cheerio from 'cheerio';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

function extractUsername(urlOrHandle, patterns) {
  const raw = (urlOrHandle || '').trim();
  if (!raw) return '';
  if (!raw.includes('/') && !raw.includes('.')) {
    return raw.replace(/^@/, '');
  }
  for (const re of patterns) {
    const match = raw.match(re);
    if (match && match[1]) {
      return match[1].replace(/\/+$/, '');
    }
  }
  try {
    const u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const parts = u.pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    return raw;
  }
}

function toDateKeyWithOffset(isoOrMs, tzOffsetMinutes = 0) {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms - tzOffsetMinutes * 60000).toISOString().slice(0, 10);
}

export async function inspectGitHub(profileUrl, token, options = {}) {
  const username = extractUsername(profileUrl, [/github\.com\/([^/?#]+)/i]);
  if (!username) throw new Error('Could not extract GitHub username from URL');

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': USER_AGENT,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let isAuthenticatedOwner = false;
  let authUser = null;
  if (token) {
    try {
      const authRes = await fetch('https://api.github.com/user', { headers });
      if (authRes.ok) {
        const candidate = await authRes.json();
        if (candidate?.login && candidate.login.toLowerCase() === username.toLowerCase()) {
          isAuthenticatedOwner = true;
          authUser = candidate;
        }
      }
    } catch {
      // Fall back to public endpoints
    }
  }

  const eventsUrl = isAuthenticatedOwner
    ? `https://api.github.com/users/${encodeURIComponent(username)}/events?per_page=30`
    : `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=30`;
  const reposUrl = isAuthenticatedOwner
    ? 'https://api.github.com/user/repos?affiliation=owner,collaborator,organization_member&sort=updated&per_page=100'
    : `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=5`;

  const [userRes, eventsRes, reposRes] = await Promise.all([
    isAuthenticatedOwner
      ? Promise.resolve({ ok: true, json: async () => authUser })
      : fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(eventsUrl, { headers }),
    fetch(reposUrl, { headers }),
  ]);

  if (!userRes.ok) {
    throw new Error(`GitHub API returned ${userRes.status} for "${username}"`);
  }

  const user = await userRes.json();
  const eventsOk = eventsRes.ok;
  const events = eventsOk ? await eventsRes.json() : [];
  const allRepos = reposRes.ok ? await reposRes.json() : [];
  const repos = Array.isArray(allRepos) ? allRepos.slice(0, 5) : [];

  const tzOffsetMinutes = Number.isFinite(Number(options.tzOffsetMinutes))
    ? Number(options.tzOffsetMinutes)
    : 0;
  const todayStr =
    typeof options.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(options.todayKey)
      ? options.todayKey
      : toDateKeyWithOffset(Date.now(), tzOffsetMinutes);

  let pushesToday = 0;
  let commitsInPushesToday = 0;
  let prsRecent = 0;

  if (Array.isArray(events)) {
    for (const ev of events) {
      const evDate = toDateKeyWithOffset(ev.created_at, tzOffsetMinutes);
      if (ev.type === 'PushEvent' && evDate === todayStr) {
        pushesToday += 1;
        commitsInPushesToday += Number(ev.payload?.size) || 0;
      }
      if (ev.type === 'PullRequestEvent') {
        prsRecent += 1;
      }
    }
  }

  const eventsLimited = !eventsOk || (Array.isArray(events) && events.length >= 30);
  const publicRepoCount = user.public_repos ?? 0;
  const privateRepoCount = isAuthenticatedOwner
    ? Math.max(
        Number(user.total_private_repos) || 0,
        Number(user.owned_private_repos) || 0,
        Array.isArray(allRepos) ? allRepos.filter((r) => r.private).length : 0
      )
    : 0;
  const totalRepoCount = isAuthenticatedOwner
    ? Math.max(
        publicRepoCount + privateRepoCount,
        Array.isArray(allRepos) ? allRepos.length : 0
      )
    : publicRepoCount;

  const metrics = isAuthenticatedOwner
    ? [
        { label: 'Total Repos', value: totalRepoCount },
        { label: 'Public / Private', value: `${publicRepoCount} / ${privateRepoCount}` },
        { label: 'Followers', value: user.followers ?? 0 },
        { label: 'Pushes Today', value: eventsOk ? pushesToday : 'Unavailable' },
        { label: 'Commits in Recent Pushes', value: eventsOk ? commitsInPushesToday : 'Unavailable' },
        { label: 'Recent PR Events', value: eventsOk ? prsRecent : 'Unavailable' },
      ]
    : [
        { label: 'Public Repos', value: publicRepoCount },
        { label: 'Followers', value: user.followers ?? 0 },
        { label: 'Public Pushes Today', value: eventsOk ? pushesToday : 'Unavailable' },
        { label: 'Commits in Public Pushes', value: eventsOk ? commitsInPushesToday : 'Unavailable' },
        { label: 'Recent PR Events', value: eventsOk ? prsRecent : 'Unavailable' },
      ];

  return {
    platform: 'github',
    username: user.login || username,
    displayName: user.name || user.login || username,
    avatarUrl: user.avatar_url,
    profileUrl: user.html_url,
    metrics,
    recentActivity: repos.map((r) => ({
      title: r.private ? `${r.name} (Private)` : r.name,
      subtitle: `${r.language || 'Repo'} • ★ ${r.stargazers_count}`,
      url: r.html_url,
    })),
    dataScopeNote: !eventsOk
      ? `GitHub events unavailable (${eventsRes.status})`
      : isAuthenticatedOwner
      ? eventsLimited
        ? 'Includes public + private repos visible to token (last 30 events)'
        : 'Includes public + private repos and recent events visible to token'
      : eventsLimited
      ? 'Based on last 30 public events only (excludes private activity)'
      : 'Based on recent public events (excludes private activity)',
    todaySignal: eventsOk ? pushesToday : 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectLeetCode(profileUrl, options = {}) {
  const username = extractUsername(profileUrl, [
    /leetcode\.com\/u\/([^/?#]+)/i,
    /leetcode\.com\/([^/?#]+)/i,
  ]);
  if (!username) throw new Error('Could not extract LeetCode username from URL');

  const query = `
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        username
        profile {
          realName
          userAvatar
          ranking
        }
        submitStats: submitStatsGlobal {
          acSubmissionNum {
            difficulty
            count
          }
        }
        userCalendar {
          streak
          totalActiveDays
          submissionCalendar
        }
        badges {
          id
          displayName
          creationDate
        }
      }
      userContestRanking(username: $username) {
        attendedContestsCount
        rating
        globalRanking
        topPercentage
      }
      recentAcSubmissionList(username: $username, limit: 20) {
        title
        titleSlug
        timestamp
      }
    }
  `;

  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Referer: 'https://leetcode.com',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({ query, variables: { username } }),
  });

  if (!res.ok) {
    throw new Error(`LeetCode GraphQL returned ${res.status}`);
  }

  const json = await res.json();
  if (Array.isArray(json?.errors) && json.errors.length > 0 && !json?.data?.matchedUser) {
    throw new Error(json.errors[0]?.message || `LeetCode GraphQL error for "${username}"`);
  }
  const user = json?.data?.matchedUser;
  if (!user) {
    throw new Error(`LeetCode user "${username}" not found`);
  }

  const acList = user.submitStats?.acSubmissionNum || [];
  const getCount = (diff) => acList.find((x) => x.difficulty === diff)?.count ?? 0;

  const tzOffsetMinutes = Number.isFinite(Number(options.tzOffsetMinutes))
    ? Number(options.tzOffsetMinutes)
    : 0;
  const todayStr =
    typeof options.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(options.todayKey)
      ? options.todayKey
      : toDateKeyWithOffset(Date.now(), tzOffsetMinutes);

  const recent = Array.isArray(json?.data?.recentAcSubmissionList) ? json.data.recentAcSubmissionList : [];
  let recentAcToday = 0;
  for (const sub of recent) {
    const subDate = toDateKeyWithOffset(Number(sub.timestamp) * 1000, tzOffsetMinutes);
    if (subDate === todayStr) recentAcToday += 1;
  }

  let calendarToday = null;
  if (user.userCalendar?.submissionCalendar) {
    try {
      const cal = JSON.parse(user.userCalendar.submissionCalendar);
      const utcTodayKey = new Date().toISOString().slice(0, 10);
      let calTotal = 0;
      for (const [tsSec, cnt] of Object.entries(cal)) {
        const calDate = new Date(Number(tsSec) * 1000).toISOString().slice(0, 10);
        if (calDate === utcTodayKey || calDate === todayStr) {
          calTotal += Number(cnt) || 0;
        }
      }
      calendarToday = calTotal;
    } catch {
      calendarToday = null;
    }
  }

  const solvedToday =
    recent.length >= 20 && calendarToday !== null
      ? Math.max(recentAcToday, calendarToday)
      : recentAcToday;

  const badges = user.badges || [];
  const contest = json?.data?.userContestRanking;
  const contestRating =
    contest && contest.rating
      ? `${Math.round(contest.rating)}${contest.topPercentage ? ` (Top ${contest.topPercentage}%)` : ''}`
      : 'Unrated';

  return {
    platform: 'leetcode',
    username: user.username,
    displayName: user.profile?.realName || user.username,
    avatarUrl: user.profile?.userAvatar,
    profileUrl: `https://leetcode.com/u/${user.username}/`,
    metrics: [
      { label: 'Total Solved', value: getCount('All') },
      { label: 'Easy / Med / Hard', value: `${getCount('Easy')} / ${getCount('Medium')} / ${getCount('Hard')}` },
      { label: 'Contest Rating', value: contestRating },
      { label: 'Contests', value: contest?.attendedContestsCount ?? 0 },
      { label: 'Streak', value: `${user.userCalendar?.streak ?? 0}d` },
      { label: 'Badges', value: badges.length },
      { label: 'Global Rank', value: user.profile?.ranking ? `#${user.profile.ranking.toLocaleString()}` : 'N/A' },
    ],
    recentActivity: [
      ...badges.slice(0, 3).map((b) => ({
        title: `🏅 Badge: ${b.displayName}`,
        subtitle: b.creationDate || 'Earned',
        url: `https://leetcode.com/u/${user.username}/`,
      })),
      ...recent.map((r) => ({
        title: r.title,
        subtitle: new Date(Number(r.timestamp) * 1000).toLocaleDateString(),
        url: `https://leetcode.com/problems/${r.titleSlug}/`,
      })),
    ],
    todaySignal: solvedToday,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectCodeChef(profileUrl) {
  const username = extractUsername(profileUrl, [/codechef\.com\/users\/([^/?#]+)/i]);
  if (!username) throw new Error('Could not extract CodeChef username from URL');

  const res = await fetch(`https://www.codechef.com/users/${encodeURIComponent(username)}`, {
    headers: { 'User-Agent': USER_AGENT },
  });

  if (!res.ok) {
    throw new Error(`CodeChef returned ${res.status} for "${username}"`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  const rating = $('.rating-number').first().text().trim() || 'Unrated';
  const stars = $('.rating-star').first().text().trim() || '—';
  const displayName = $('.h2-style').first().text().trim() || username;
  const solvedText = $('h3:contains("Total Problems Solved")').text() || '';
  const solvedMatch = solvedText.match(/(\d+)/);
  const totalSolved = solvedMatch ? Number(solvedMatch[1]) : 'N/A';

  const globalRank = $('.rating-ranks ul li').first().find('strong').text().trim() || 'N/A';

  return {
    platform: 'codechef',
    username,
    displayName,
    avatarUrl: null,
    profileUrl: `https://www.codechef.com/users/${username}`,
    metrics: [
      { label: 'Rating', value: rating },
      { label: 'Stars', value: stars },
      { label: 'Problems Solved', value: totalSolved },
      { label: 'Global Rank', value: globalRank },
    ],
    recentActivity: [],
    todaySignal: 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectGfG(profileUrl) {
  const raw = (profileUrl || '').trim();
  const isProfileUrl = /geeksforgeeks\.org\/(user|profile)\//i.test(raw) || (!raw.includes('/') && !raw.includes('.'));
  if (!isProfileUrl) {
    const info = await inspectGenericProfile(raw, 'gfg');
    if (raw.includes('gfg-160')) {
      info.metrics = [
        { label: 'Challenge', value: 'GfG 160 Days DSA' },
        { label: 'Target', value: '160 Days' },
        { label: 'Status', value: 'Tracked' },
      ];
    }
    return info;
  }

  const username = extractUsername(profileUrl, [
    /geeksforgeeks\.org\/user\/([^/?#]+)/i,
    /geeksforgeeks\.org\/profile\/([^/?#]+)/i,
    /auth\.geeksforgeeks\.org\/user\/([^/?#]+)/i,
  ]);
  if (!username) throw new Error('Could not extract GeeksforGeeks username from URL');

  const url = raw.startsWith('http') ? raw : `https://www.geeksforgeeks.org/user/${encodeURIComponent(username)}/`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });

  if (!res.ok) {
    throw new Error(`GeeksforGeeks returned ${res.status} for "${username}"`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  const extractJsonNum = (field) => {
    const re = new RegExp(`\\\\?"${field}\\\\?":\\s*(\\d+)`, 'i');
    const m = html.match(re);
    return m ? m[1] : null;
  };

  const codingScore =
    extractJsonNum('score') ??
    (bodyText.match(/Coding Score\s*(\d+)/i)?.[1] || 'N/A');
  const problemsSolved =
    extractJsonNum('total_problems_solved') ??
    (bodyText.match(/Problems?\s*Solved\s*(\d+)/i)?.[1] || 'N/A');
  const potdStreak =
    extractJsonNum('pod_solved_current_streak') ??
    extractJsonNum('pod_solved_longest_streak') ??
    (bodyText.match(/POTD\s*Streak\s*(\d+)/i)?.[1] || null);
  const instituteRank = extractJsonNum('institute_rank');

  return {
    platform: 'gfg',
    username,
    displayName: username,
    avatarUrl: null,
    profileUrl: url,
    metrics: [
      { label: 'Coding Score', value: codingScore },
      { label: 'Problems Solved', value: problemsSolved },
      { label: 'POTD Streak', value: potdStreak !== null ? `${potdStreak}d` : 'N/A' },
      ...(instituteRank ? [{ label: 'Institute Rank', value: `#${instituteRank}` }] : []),
    ],
    recentActivity: [],
    todaySignal: 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectHackerRank(profileUrl) {
  const username = extractUsername(profileUrl, [
    /hackerrank\.com\/profile\/([^/?#]+)/i,
    /hackerrank\.com\/([^/?#]+)/i,
  ]);
  if (!username) throw new Error('Could not extract HackerRank username from URL');

  const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };
  const [profRes, badgesRes, certsRes] = await Promise.all([
    fetch(`https://www.hackerrank.com/rest/contests/master/hackers/${encodeURIComponent(username)}/profile`, { headers }),
    fetch(`https://www.hackerrank.com/rest/hackers/${encodeURIComponent(username)}/badges`, { headers }),
    fetch(`https://www.hackerrank.com/community/v1/test_results/hacker_certificate?username=${encodeURIComponent(username)}`, { headers }).catch(() => null),
  ]);

  if (!profRes.ok) {
    throw new Error(`HackerRank returned ${profRes.status} for "${username}"`);
  }

  const profJson = await profRes.json();
  const badgesJson = badgesRes.ok ? await badgesRes.json() : { models: [] };
  const certsJson = certsRes && certsRes.ok ? await certsRes.json() : { data: [] };
  const model = profJson.model || {};
  const badges = Array.isArray(badgesJson.models) ? badgesJson.models : [];
  const certs = Array.isArray(certsJson.data) ? certsJson.data : [];

  return {
    platform: 'hackerrank',
    username,
    displayName: model.name || username,
    avatarUrl: model.avatar || null,
    profileUrl: `https://www.hackerrank.com/profile/${username}`,
    metrics: [
      { label: 'Badges Earned', value: badges.length },
      { label: 'Certificates', value: certs.length },
      { label: 'Country', value: model.country || 'N/A' },
      {
        label: 'Top Track',
        value: badges[0] ? `${badges[0].badge_name} (${badges[0].stars}★)` : 'None yet',
      },
    ],
    recentActivity: [
      ...certs.slice(0, 4).map((c) => ({
        title: `📜 Cert: ${c.attributes?.certificate?.label || c.attributes?.certificate_id || 'Certificate'}`,
        subtitle: c.attributes?.completed_at ? new Date(c.attributes.completed_at).toLocaleDateString() : 'Verified',
        url: `https://www.hackerrank.com/certificates/${c.id}`,
      })),
      ...badges.slice(0, 5).map((b) => ({
        title: `⭐ ${b.badge_name} — ${b.stars}★`,
        subtitle: `Solved: ${b.solved} | Points: ${b.current_points}`,
        url: `https://www.hackerrank.com/profile/${username}`,
      })),
    ],
    todaySignal: 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectGenericProfile(profileUrl, platform = 'custom') {
  const raw = (profileUrl || '').trim();
  if (!raw) throw new Error('Profile URL is empty');
  const url = raw.startsWith('http') ? raw : `https://${raw}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Site returned ${res.status}`);
  }
  const html = await res.text();
  const $ = cheerio.load(html);
  const title = $('meta[property="og:title"]').attr('content') || $('title').text().trim() || url;
  const desc = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || '';
  const image = $('meta[property="og:image"]').attr('content') || null;

  return {
    platform,
    username: title.slice(0, 40),
    displayName: title.slice(0, 60),
    avatarUrl: image,
    profileUrl: url,
    metrics: [
      { label: 'Status', value: 'Connected' },
      { label: 'Summary', value: desc ? `${desc.slice(0, 48)}...` : 'Profile Verified' },
    ],
    recentActivity: [],
    todaySignal: 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectKaggle(profileUrl) {
  const username = extractUsername(profileUrl, [/kaggle\.com\/([^/?#]+)/i]);
  if (!username) throw new Error('Could not extract Kaggle username from URL');

  const url = `https://www.kaggle.com/${encodeURIComponent(username)}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Kaggle returned ${res.status} for "${username}"`);

  const html = await res.text();
  const $ = cheerio.load(html);
  const title = $('meta[property="og:title"]').attr('content') || username;
  const image = $('meta[property="og:image"]').attr('content') || null;
  const tierMatch = html.match(/"performanceTier":"([^"]+)"/i);
  const followersMatch = html.match(/"followersCount":(\d+)/i);

  return {
    platform: 'kaggle',
    username,
    displayName: title.replace(/\s*\|\s*Kaggle.*/i, '').trim() || username,
    avatarUrl: image,
    profileUrl: url,
    metrics: [
      { label: 'Tier', value: tierMatch ? tierMatch[1] : 'Contributor' },
      { label: 'Followers', value: followersMatch ? Number(followersMatch[1]) : 'N/A' },
      { label: 'Status', value: 'Connected' },
    ],
    recentActivity: [],
    todaySignal: 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectHuggingFace(profileUrl) {
  const username = extractUsername(profileUrl, [/huggingface\.co\/([^/?#]+)/i]);
  if (!username) throw new Error('Could not extract Hugging Face username from URL');

  const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };
  const [modelsRes, datasetsRes, spacesRes] = await Promise.all([
    fetch(`https://huggingface.co/api/models?author=${encodeURIComponent(username)}&limit=5`, { headers }),
    fetch(`https://huggingface.co/api/datasets?author=${encodeURIComponent(username)}&limit=5`, { headers }),
    fetch(`https://huggingface.co/api/spaces?author=${encodeURIComponent(username)}&limit=5`, { headers }),
  ]);

  const models = modelsRes.ok ? await modelsRes.json() : [];
  const datasets = datasetsRes.ok ? await datasetsRes.json() : [];
  const spaces = spacesRes.ok ? await spacesRes.json() : [];

  return {
    platform: 'huggingface',
    username,
    displayName: username,
    avatarUrl: null,
    profileUrl: `https://huggingface.co/${username}`,
    metrics: [
      { label: 'Models', value: Array.isArray(models) ? models.length : 0 },
      { label: 'Datasets', value: Array.isArray(datasets) ? datasets.length : 0 },
      { label: 'Spaces', value: Array.isArray(spaces) ? spaces.length : 0 },
    ],
    recentActivity: [
      ...(Array.isArray(spaces) ? spaces : []).slice(0, 3).map((s) => ({
        title: `🚀 Space: ${s.id}`,
        subtitle: `♥ ${s.likes ?? 0}`,
        url: `https://huggingface.co/spaces/${s.id}`,
      })),
      ...(Array.isArray(models) ? models : []).slice(0, 3).map((m) => ({
        title: `🤖 Model: ${m.id}`,
        subtitle: `↓ ${m.downloads ?? 0}`,
        url: `https://huggingface.co/${m.id}`,
      })),
    ],
    todaySignal: 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectCodeforces(profileUrl) {
  const username = extractUsername(profileUrl, [/codeforces\.com\/profile\/([^/?#]+)/i]);
  if (!username) throw new Error('Could not extract Codeforces handle from URL');

  const res = await fetch(
    `https://codeforces.com/api/user.info?handles=${encodeURIComponent(username)}`,
    { headers: { 'User-Agent': USER_AGENT } }
  );
  if (!res.ok) throw new Error(`Codeforces API returned ${res.status}`);
  const data = await res.json();
  const u = data?.result?.[0];
  if (!u) throw new Error(`Codeforces user "${username}" not found`);

  return {
    platform: 'codeforces',
    username: u.handle,
    displayName: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.handle,
    avatarUrl: u.titlePhoto || null,
    profileUrl: `https://codeforces.com/profile/${u.handle}`,
    metrics: [
      { label: 'Contest Rating', value: u.rating ?? 'Unrated' },
      { label: 'Max Rating', value: u.maxRating ?? 'N/A' },
      { label: 'Rank', value: u.rank || 'Unrated' },
    ],
    recentActivity: [],
    todaySignal: 0,
    fetchedAt: new Date().toISOString(),
  };
}

export async function inspectProfile(platform, profileUrl, options = {}) {
  const urlLower = (profileUrl || '').toLowerCase();
  if (platform === 'codeforces' || urlLower.includes('codeforces.com/')) {
    return inspectCodeforces(profileUrl);
  }
  switch (platform) {
    case 'github':
      return inspectGitHub(profileUrl, options.githubToken, options);
    case 'leetcode':
      return inspectLeetCode(profileUrl, options);
    case 'codechef':
      return inspectCodeChef(profileUrl);
    case 'gfg':
      return inspectGfG(profileUrl);
    case 'hackerrank':
      return inspectHackerRank(profileUrl);
    case 'kaggle':
      return inspectKaggle(profileUrl);
    case 'huggingface':
      return inspectHuggingFace(profileUrl);
    default:
      return inspectGenericProfile(profileUrl, platform);
  }
}
