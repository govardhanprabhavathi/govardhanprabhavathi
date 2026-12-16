import fs from 'fs';
import path from 'path';

const USERNAME = process.env.GITHUB_USERNAME || 'govardhanprabhavathi';
const TOKEN = process.env.GH_STATS_TOKEN || process.env.GITHUB_TOKEN;

if (!TOKEN) {
  console.error('Missing GH_STATS_TOKEN or GITHUB_TOKEN environment variable.');
  process.exit(1);
}

const THEMES = {
  dark: {
    green: '#3fb950',
    text: '#f0f6fc',
    subtext: '#d1d7e0',
    muted: '#9198a1',
    line: '#262c36',
    bar: '#3d444d',
    boardEmpty: '#151b23',
  },
  light: {
    green: '#1a7f37',
    text: '#1f2328',
    subtext: '#353c44',
    muted: '#59636e',
    line: '#e4e8ec',
    bar: '#d1d9e0',
    boardEmpty: '#f6f8fa',
  },
};

const FONT_MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace";
const FONT_SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',sans-serif";
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce){*{animation:none!important}}';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmtMonthDay(isoDate) {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${d}`;
}

async function fetchGitHubData() {
  const query = `
    query($login: String!) {
      user(login: $login) {
        name
        bio
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: PUSHED_AT, direction: DESC}) {
          nodes {
            name
            isPrivate
            languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
          totalRepositoryContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                contributionCount
                date
                weekday
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'govardhanprabhavathi-profile-updater',
    },
    body: JSON.stringify({ query, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  if (!json.data?.user) {
    throw new Error(`User ${USERNAME} not found`);
  }
  return json.data.user;
}

function renderMast(user, mode) {
  const t = THEMES[mode];
  const cc = user.contributionsCollection;
  const weeks = cc.contributionCalendar.weeks || [];
  const lastWeek = weeks[weeks.length - 1];
  const lastDay = lastWeek?.contributionDays?.[lastWeek.contributionDays.length - 1]?.date;
  const year = lastDay ? Number(lastDay.slice(0, 4)) : new Date().getUTCFullYear();

  const totalContributions = cc.contributionCalendar.totalContributions || 0;
  const commits = (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
  const prs = cc.totalPullRequestContributions || 0;
  const reviews = cc.totalPullRequestReviewContributions || 0;

  const displayName = escapeXml(user.name || USERNAME);
  const bio = escapeXml(user.bio || 'AI Engineer & Software Engineer');

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="250" viewBox="0 0 880 250" role="img" aria-label="${displayName}: the year in data"><style>${REDUCED_MOTION}</style><text x="0" y="26" font-family="${FONT_MONO}" font-size="12" letter-spacing=".14em" fill="${t.green}">THE YEAR IN DATA · ${year}</text><text x="-2" y="88" font-family="${FONT_SANS}" font-size="54" font-weight="700" letter-spacing="-.04em" fill="${t.text}">${displayName}</text><text x="0" y="124" font-family="${FONT_SANS}" font-size="19" fill="${t.subtext}">${bio}</text><line x1="0" y1="152" x2="880" y2="152" stroke="${t.line}"/><text x="0" y="194" font-family="${FONT_SANS}" font-size="34" font-weight="700" letter-spacing="-.03em" fill="${t.green}">${totalContributions}</text><text x="0" y="216" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}">contributions</text><text x="220" y="194" font-family="${FONT_SANS}" font-size="34" font-weight="700" letter-spacing="-.03em" fill="${t.text}">${commits}</text><text x="220" y="216" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}">commits</text><text x="440" y="194" font-family="${FONT_SANS}" font-size="34" font-weight="700" letter-spacing="-.03em" fill="${t.text}">${prs}</text><text x="440" y="216" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}">pull requests</text><text x="660" y="194" font-family="${FONT_SANS}" font-size="34" font-weight="700" letter-spacing="-.03em" fill="${t.text}">${reviews}</text><text x="660" y="216" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}">reviews</text></svg>`;
}

function renderLife(user, mode) {
  const t = THEMES[mode];
  const COLS = 53;
  const ROWS = 21;
  const PITCH = 15;
  const SIZE = 13;
  const Y_OFFSET = 92;
  const GENS = 24;

  const weeks = (user.contributionsCollection.contributionCalendar.weeks || []).slice(-COLS);
  let grid = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
  const colStart = Math.max(0, COLS - weeks.length);

  weeks.forEach((week, wIdx) => {
    const col = colStart + wIdx;
    for (const day of week.contributionDays || []) {
      if (day.contributionCount > 0) {
        const row = 7 + day.weekday;
        if (row >= 0 && row < ROWS) {
          grid[row][col] = 1;
        }
      }
    }
  });

  const frames = [grid];
  for (let g = 1; g < GENS; g++) {
    const prev = frames[g - 1];
    const next = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        let neighbors = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = (r + dr + ROWS) % ROWS;
            const nc = (c + dc + COLS) % COLS;
            neighbors += prev[nr][nc];
          }
        }
        if (prev[r][c] === 1) {
          next[r][c] = neighbors === 2 || neighbors === 3 ? 1 : 0;
        } else {
          next[r][c] = neighbors === 3 ? 1 : 0;
        }
      }
    }
    frames.push(next);
  }

  const totalUnits = 27; // Gen 0 gets 4 units (~14.81%), Gen 1..23 get 1 unit each (~3.70%)
  let styles = '';
  let groups = '';

  for (let g = 0; g < GENS; g++) {
    const startPct = g === 0 ? 0 : ((4 + (g - 1)) / totalUnits) * 100;
    const endPct = g === 0 ? (4 / totalUnits) * 100 : ((4 + g) / totalUnits) * 100;
    styles += `.g${g}{animation:k${g} 12.2s steps(1) infinite}@keyframes k${g}{0%{opacity:0}${startPct.toFixed(2)}%{opacity:1}${endPct.toFixed(2)}%{opacity:0}}`;

    let pathData = '';
    const frame = frames[g];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (frame[r][c] === 1) {
          const x = c * PITCH;
          const y = Y_OFFSET + r * PITCH;
          pathData += `M${x} ${y}h${SIZE}v${SIZE}h-${SIZE}z`;
        }
      }
    }
    const label = g === 0 ? 'generation 0 · my year' : `generation ${g}`;
    groups += `<g class="g${g}" fill="${t.green}" opacity="0"><path d="${pathData}"/><text x="880" y="429" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}" text-anchor="end">${label}</text></g>`;
  }

  styles += `@media (prefers-reduced-motion: reduce){.g0{opacity:1!important}}${REDUCED_MOTION}`;
  const patternId = `board-${mode}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="441" viewBox="0 0 880 441" role="img" aria-label="My contribution calendar as the first generation of the Game of Life"><style>${styles}</style><text x="0" y="26" font-family="${FONT_MONO}" font-size="12" letter-spacing=".14em" fill="${t.green}">GAME OF LIFE</text><text x="0" y="58" font-family="${FONT_SANS}" font-size="26" font-weight="700" letter-spacing="-.02em" fill="${t.text}">Generation 0 is my real year</text><text x="0" y="80" font-family="${FONT_SANS}" font-size="15" fill="${t.muted}">Every green square is a day I contributed. Then the rules of life take over.</text><defs><pattern id="${patternId}" width="${PITCH}" height="${PITCH}" patternUnits="userSpaceOnUse" y="${Y_OFFSET}"><rect width="${SIZE}" height="${SIZE}" fill="${t.boardEmpty}"/></pattern></defs><rect y="${Y_OFFSET}" width="${COLS * PITCH}" height="${ROWS * PITCH}" fill="url(#${patternId})"/>${groups}</svg>`;
}

function renderTimeline(user, mode) {
  const t = THEMES[mode];
  const weeks = user.contributionsCollection.contributionCalendar.weeks || [];
  const weekTotals = weeks.map((w) =>
    (w.contributionDays || []).reduce((acc, d) => acc + (d.contributionCount || 0), 0)
  );

  // Longest streak
  let best = { len: 0, start: null, end: null, startWeek: 0, endWeek: 0 };
  let cur = { len: 0, start: null, end: null, startWeek: 0, endWeek: 0 };

  weeks.forEach((w, wIdx) => {
    for (const d of w.contributionDays || []) {
      if (d.contributionCount > 0) {
        if (cur.len === 0) {
          cur = { len: 1, start: d.date, end: d.date, startWeek: wIdx, endWeek: wIdx };
        } else {
          cur.len += 1;
          cur.end = d.date;
          cur.endWeek = wIdx;
        }
        if (cur.len >= best.len) {
          best = { ...cur };
        }
      } else {
        cur = { len: 0, start: null, end: null, startWeek: 0, endWeek: 0 };
      }
    }
  });

  const n = Math.max(2, weekTotals.length);
  const maxVal = Math.max(1, ...weekTotals);
  const points = weekTotals.map((val, i) => {
    const x = (i / (n - 1)) * 880;
    const y = 250 - (val / maxVal) * 140;
    return [x, y];
  });

  const linePath = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L880,250 L0,250 Z`;

  let highlightRect = '';
  if (best.len > 0) {
    const x1 = (best.startWeek / (n - 1)) * 880;
    const x2 = (best.endWeek / (n - 1)) * 880;
    const w = Math.max(12, x2 - x1);
    const rx = Math.min(880 - w, x1);
    highlightRect = `<rect x="${rx.toFixed(1)}" y="96" width="${w.toFixed(1)}" height="154" fill="${t.green}" opacity=".12"/>`;
  }

  // Month labels
  let monthLabels = '';
  let lastMonth = -1;
  weeks.forEach((w, i) => {
    const firstDay = w.contributionDays?.[0];
    if (!firstDay) return;
    const month = Number(firstDay.date.slice(5, 7)) - 1;
    if (month !== lastMonth) {
      const x = (i / (n - 1)) * 880;
      if (x >= 20 && x <= 855) {
        monthLabels += `<text x="${Math.round(x)}" y="272" font-family="${FONT_MONO}" font-size="11" fill="${t.muted}">${MONTH_NAMES[month]}</text>`;
      }
      lastMonth = month;
    }
  });

  const dayWord = best.len === 1 ? 'day' : 'days';
  const headline = best.len > 0 ? `Longest streak: ${best.len} ${dayWord} in a row` : 'No active streak yet';
  const sub =
    best.len > 0
      ? `From ${fmtMonthDay(best.start)} to ${fmtMonthDay(best.end)}, highlighted below.`
      : 'Contributions across the last 52 weeks.';

  const style = `.line{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 2.4s ease-out forwards}@keyframes draw{to{stroke-dashoffset:0}}.area{animation:area 1s ease-out 1.6s forwards}@keyframes area{to{opacity:.14}}@media (prefers-reduced-motion: reduce){.line{stroke-dashoffset:0}.area{opacity:.14}}${REDUCED_MOTION}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="284" viewBox="0 0 880 284" role="img" aria-label="Contributions week by week; longest streak ${best.len} ${dayWord}"><style>${style}</style><text x="0" y="26" font-family="${FONT_MONO}" font-size="12" letter-spacing=".14em" fill="${t.green}">THE YEAR, WEEK BY WEEK</text><text x="0" y="58" font-family="${FONT_SANS}" font-size="26" font-weight="700" letter-spacing="-.02em" fill="${t.text}">${headline}</text><text x="0" y="84" font-family="${FONT_SANS}" font-size="15" fill="${t.muted}">${sub}</text>${highlightRect}<path d="${areaPath}" fill="${t.green}" opacity="0" class="area"/><path d="${linePath}" fill="none" stroke="${t.green}" stroke-width="2.5" stroke-linejoin="round" pathLength="1" class="line"/><line x1="0" y1="250" x2="880" y2="250" stroke="${t.line}"/>${monthLabels}</svg>`;
}

function renderRhythm(user, mode) {
  const t = THEMES[mode];
  const countsByWeekday = new Array(7).fill(0); // 0=Sun..6=Sat
  for (const w of user.contributionsCollection.contributionCalendar.weeks || []) {
    for (const d of w.contributionDays || []) {
      countsByWeekday[d.weekday] += d.contributionCount || 0;
    }
  }

  const order = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sun
  const shortLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const total = countsByWeekday.reduce((a, b) => a + b, 0);
  const weekend = countsByWeekday[0] + countsByWeekday[6];
  const weekendPct = total > 0 ? Math.round((weekend / total) * 100) : 0;

  let busiestIdx = 0;
  let maxCount = 0;
  order.forEach((wd) => {
    if (countsByWeekday[wd] >= maxCount) {
      maxCount = countsByWeekday[wd];
      busiestIdx = wd;
    }
  });
  maxCount = Math.max(1, maxCount);

  let bars = '';
  order.forEach((wd, i) => {
    const val = countsByWeekday[wd];
    const h = val === 0 ? 4 : Math.max(12, Math.round((val / maxCount) * 178));
    const x = i * 126;
    const y = 300 - h;
    const isBusiest = wd === busiestIdx && val > 0;
    const fill = isBusiest ? t.green : t.bar;
    const barDelay = (i * 0.08).toFixed(2);
    const lblDelay = (0.6 + i * 0.08).toFixed(2);
    bars += `<rect x="${x}" y="${y}" width="96" height="${h}" rx="6" fill="${fill}" class="grow" style="animation-delay:${barDelay}s;transform-origin:${x}px 300px"/><text x="${x + 48}" y="322" font-family="${FONT_MONO}" font-size="13" fill="${t.muted}" text-anchor="middle">${shortLabels[wd]}</text><text x="${x + 48}" y="${y - 10}" font-family="${FONT_MONO}" font-size="12" fill="${t.subtext}" text-anchor="middle" class="fade" style="animation-delay:${lblDelay}s">${val}</text>`;
  });

  const busiestName = FULL_DAYS[busiestIdx];
  const style = `.grow{transform:scaleY(0);animation:grow .9s cubic-bezier(.2,.9,.3,1) forwards}@keyframes grow{to{transform:scaleY(1)}}.fade{opacity:0;animation:fade .5s ease-out forwards}@keyframes fade{to{opacity:1}}@media (prefers-reduced-motion: reduce){.grow{transform:none}.fade{opacity:1}}${REDUCED_MOTION}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="334" viewBox="0 0 880 334" role="img" aria-label="Contributions by weekday; busiest: ${busiestName}"><style>${style}</style><text x="0" y="26" font-family="${FONT_MONO}" font-size="12" letter-spacing=".14em" fill="${t.green}">RHYTHM</text><text x="0" y="58" font-family="${FONT_SANS}" font-size="26" font-weight="700" letter-spacing="-.02em" fill="${t.text}">${busiestName}s are my busiest day</text><text x="0" y="84" font-family="${FONT_SANS}" font-size="15" fill="${t.muted}">${weekendPct}% of my contributions land on weekends.</text>${bars}</svg>`;
}

function hexLuminance(hex) {
  const clean = (hex || '#888888').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function packCircles(langs) {
  if (langs.length === 0) return [];
  const maxPct = langs[0].pct || 1;
  const items = langs.map((l) => ({
    ...l,
    r: Math.max(38, Math.min(96, Math.round(96 * Math.sqrt(l.pct / maxPct)))),
  }));

  const placed = [];
  const cxCenter = 440;
  const cyCenter = 208;
  const pad = 10;
  const minX = 12;
  const maxX = 868;
  const minY = 88;
  const maxY = 324;

  function fits(x, y, r) {
    if (x - r < minX || x + r > maxX || y - r < minY || y + r > maxY) return false;
    for (const other of placed) {
      if (Math.hypot(x - other.x, y - other.y) < r + other.r + pad - 0.5) {
        return false;
      }
    }
    return true;
  }

  items.forEach((item, idx) => {
    if (idx === 0) {
      placed.push({ ...item, x: cxCenter, y: cyCenter });
      return;
    }

    let bestPos = null;
    let bestScore = Infinity;

    for (const anchor of placed) {
      const dist = anchor.r + item.r + pad;
      for (let deg = 0; deg < 360; deg += 3) {
        const rad = (deg * Math.PI) / 180;
        const x = anchor.x + Math.cos(rad) * dist;
        const y = anchor.y + Math.sin(rad) * dist;
        if (fits(x, y, item.r)) {
          const score = Math.hypot(x - cxCenter, (y - cyCenter) * 1.35);
          if (score < bestScore) {
            bestScore = score;
            bestPos = { ...item, x, y };
          }
        }
      }
    }

    if (!bestPos) {
      for (let x = minX + item.r; x <= maxX - item.r; x += 12) {
        for (let y = minY + item.r; y <= maxY - item.r; y += 12) {
          if (fits(x, y, item.r)) {
            const score = Math.hypot(x - cxCenter, (y - cyCenter) * 1.35);
            if (score < bestScore) {
              bestScore = score;
              bestPos = { ...item, x, y };
            }
          }
        }
      }
    }

    if (bestPos) {
      placed.push(bestPos);
    }
  });

  return placed;
}

function renderBubbles(user, mode) {
  const t = THEMES[mode];
  const totals = new Map();

  for (const repo of user.repositories?.nodes || []) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const existing = totals.get(name) || { name, size: 0, color: edge.node.color || '#8b949e' };
      existing.size += edge.size || 0;
      totals.set(name, existing);
    }
  }

  const grandTotal = Array.from(totals.values()).reduce((a, b) => a + b.size, 0) || 1;
  const topLangs = Array.from(totals.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({ ...l, pct: Math.round((l.size / grandTotal) * 100) }))
    .filter((l) => l.pct >= 1)
    .slice(0, 5);

  const circles = packCircles(topLangs);
  const ariaSummary = topLangs.map((l) => `${l.name} ${l.pct}%`).join(', ');
  const style = `.pop{transform:scale(0);animation:pop .7s cubic-bezier(.2,1.4,.4,1) forwards}@keyframes pop{to{transform:scale(1)}}@media (prefers-reduced-motion: reduce){.pop{transform:none}}${REDUCED_MOTION}`;

  let body = '';
  circles.forEach((c, idx) => {
    let fill = c.color || '#8b949e';
    let labelFill = '#ffffff';
    if (hexLuminance(fill) > 0.68) {
      if (mode === 'light') {
        fill = '#9d923b';
      } else {
        labelFill = '#1f2328';
      }
    }
    const fontSize = c.r >= 76 ? 20 : c.r >= 55 ? 17 : 13;
    const delay = (idx * 0.12).toFixed(2);
    body += `<g class="pop" style="animation-delay:${delay}s;transform-origin:${Math.round(c.x)}px ${Math.round(c.y)}px"><circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${c.r.toFixed(1)}" fill="${fill}"/><text x="${c.x.toFixed(1)}" y="${(c.y - 2).toFixed(1)}" font-family="${FONT_SANS}" font-size="${fontSize}" font-weight="700" fill="${labelFill}" text-anchor="middle">${escapeXml(c.name)}</text><text x="${c.x.toFixed(1)}" y="${(c.y + 18).toFixed(1)}" font-family="${FONT_MONO}" font-size="12" fill="${labelFill}" text-anchor="middle" opacity=".85">${c.pct}%</text></g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="330" viewBox="0 0 880 330" role="img" aria-label="Languages: ${escapeXml(ariaSummary)}"><style>${style}</style><text x="0" y="26" font-family="${FONT_MONO}" font-size="12" letter-spacing=".14em" fill="${t.green}">LANGUAGES</text><text x="0" y="58" font-family="${FONT_SANS}" font-size="26" font-weight="700" letter-spacing="-.02em" fill="${t.text}">What my code is made of</text>${body}</svg>`;
}

function renderRadar(user, mode) {
  const t = THEMES[mode];
  const cc = user.contributionsCollection;
  const commits = (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
  const prs = cc.totalPullRequestContributions || 0;
  const reviews = cc.totalPullRequestReviewContributions || 0;
  const issues = cc.totalIssueContributions || 0;
  const newRepos = cc.totalRepositoryContributions || 0;

  const axes = [
    { label: 'Commits', val: commits, tx: 300, ty: 74, anchor: 'middle' },
    { label: 'Pull requests', val: prs, tx: 448, ty: 182, anchor: 'start' },
    { label: 'Reviews', val: reviews, tx: 392, ty: 356, anchor: 'start' },
    { label: 'Issues', val: issues, tx: 208, ty: 356, anchor: 'end' },
    { label: 'New repos', val: newRepos, tx: 152, ty: 182, anchor: 'end' },
  ];

  const cx = 300;
  const cy = 230;
  const maxR = 130;

  let rings = '';
  for (let ring = 1; ring <= 4; ring++) {
    const r = (ring / 4) * maxR;
    const pts = axes
      .map((_, i) => {
        const a = ((-90 + i * 72) * Math.PI) / 180;
        return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
      })
      .join(' ');
    rings += `<polygon points="${pts}" fill="none" stroke="${t.line}"/>`;
  }

  let spokes = '';
  axes.forEach((ax, i) => {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    const ex = cx + Math.cos(a) * maxR;
    const ey = cy + Math.sin(a) * maxR;
    spokes += `<line x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${t.line}"/><text x="${ax.tx}" y="${ax.ty}" font-family="${FONT_SANS}" font-size="14" font-weight="600" fill="${t.text}" text-anchor="${ax.anchor}">${ax.label}</text><text x="${ax.tx}" y="${ax.ty + 17}" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}" text-anchor="${ax.anchor}">${ax.val}</text>`;
  });

  const maxAxis = Math.max(100, commits, prs, reviews, issues, newRepos);
  const logDenom = Math.log10(maxAxis * 4 + 1);
  const dataPts = axes.map((ax, i) => {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    const norm = ax.val === 0 ? 0.04 : Math.max(0.08, Math.log10(ax.val + 1) / logDenom);
    const r = norm * maxR;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

  const polyPts = dataPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const dots = dataPts
    .map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${t.green}" class="dot"/>`)
    .join('');

  let headline1 = 'Mostly starting new';
  let headline2 = 'things.';
  if (prs + reviews >= 20) {
    headline1 = 'Shipping and reviewing';
    headline2 = 'across repositories.';
  } else if (newRepos < 5 && commits > 100) {
    headline1 = 'Deep focus on core';
    headline2 = 'projects.';
  }

  const style = `.draw{stroke-dasharray:1;stroke-dashoffset:1;fill-opacity:0;animation:draw 1.6s ease-out forwards,fill 1s ease-out 1.2s forwards}@keyframes draw{to{stroke-dashoffset:0}}@keyframes fill{to{fill-opacity:.22}}.dot{opacity:0;animation:fade .4s ease-out 1.4s forwards}@keyframes fade{to{opacity:1}}@media (prefers-reduced-motion: reduce){.draw{stroke-dashoffset:0;fill-opacity:.22}.dot{opacity:1}}${REDUCED_MOTION}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="410" viewBox="0 0 880 410" role="img" aria-label="How I work: ${commits} commits, ${prs} pull requests, ${reviews} reviews, ${issues} issues, ${newRepos} new repos"><style>${style}</style><text x="0" y="26" font-family="${FONT_MONO}" font-size="12" letter-spacing=".14em" fill="${t.green}">HOW I WORK</text><text x="0" y="58" font-family="${FONT_SANS}" font-size="26" font-weight="700" letter-spacing="-.02em" fill="${t.text}">Where my time goes</text>${rings}${spokes}<polygon points="${polyPts}" fill="${t.green}" fill-opacity=".22" stroke="${t.green}" stroke-width="2.5" stroke-linejoin="round" class="draw" pathLength="1"/>${dots}<text x="560" y="170" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="${t.text}">${headline1}</text><text x="560" y="198" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="${t.text}">${headline2}</text><text x="560" y="242" font-family="${FONT_SANS}" font-size="15" fill="${t.muted}">Scales are logarithmic, so a few</text><text x="560" y="263" font-family="${FONT_SANS}" font-size="15" fill="${t.muted}">reviews still show. Numbers are the</text><text x="560" y="284" font-family="${FONT_SANS}" font-size="15" fill="${t.muted}">last 12 months of GitHub activity.</text></svg>`;
}

async function main() {
  const assetsDir = path.resolve('assets');
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  const user = await fetchGitHubData();

  const sections = {
    'story-mast': renderMast,
    'story-life': renderLife,
    'story-timeline': renderTimeline,
    'story-rhythm': renderRhythm,
    'story-bubbles': renderBubbles,
    'story-radar': renderRadar,
  };

  for (const [name, renderer] of Object.entries(sections)) {
    for (const mode of ['dark', 'light']) {
      const svg = renderer(user, mode);
      const fileName = `${name}-${mode}.svg`;
      fs.writeFileSync(path.join(assetsDir, fileName), svg, 'utf-8');
      console.log(`Updated ${fileName}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
