import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'http://localhost:4173';

const ALL_28_ROUTES = [
  '/',
  '/dashboard',
  '/live-matches',
  '/match-analytics',
  '/match-explorer',
  '/formats',
  '/international',
  '/domestic',
  '/mens-womens',
  '/youth-junior',
  '/club-academy',
  '/tournaments',
  '/countries',
  '/records',
  '/player-universe',
  '/players',
  '/player-profile',
  '/player-comparison',
  '/head-to-head',
  '/ai-player-intelligence',
  '/predictions',
  '/leaderboard',
  '/fan-chat',
  '/ask-ai',
  '/my-cricket',
  '/news',
  '/automation-sync',
  '/settings',
];

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1280', width: 1280, height: 800 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-360', width: 360, height: 780 },
];

function findExistingChromiumExe() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  const dirs = fs
    .readdirSync(base)
    .filter((d) => d.startsWith('chromium-'))
    .sort()
    .reverse();
  for (const dir of dirs) {
    const candidate = path.join(base, dir, 'chrome-win64', 'chrome.exe');
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function run() {
  const executablePath = findExistingChromiumExe();
  console.log('Launching Chromium:', executablePath || 'default playwright chromium');
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  const pageErrors = [];
  const consoleErrors = [];
  const localFailedRequests = [];
  const externalFailedRequests = [];
  const overflowIssues = [];
  const missingH1Routes = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('ERR_NAME_NOT_RESOLVED') && !text.includes('fonts.googleapis.com')) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('requestfailed', (req) => {
      const url = req.url();
      const failure = req.failure()?.errorText || 'failed';
      if (url.startsWith(BASE_URL)) {
        localFailedRequests.push(`${url} (${failure})`);
      } else {
        externalFailedRequests.push(`${url} (${failure})`);
      }
    });

    // 1. Test all 28 routes across all 5 viewports for overflow, H1 visibility & errors
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ALL_28_ROUTES) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('main h1', { timeout: 5000 }).catch(() => {});

        const check = await page.evaluate(() => {
          const docOverflow = document.documentElement.scrollWidth > window.innerWidth;
          const h1 = document.querySelector('main h1');
          const h1Visible = Boolean(h1 && h1.textContent && h1.textContent.trim().length > 0);
          return {
            docOverflow,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            h1Visible,
          };
        });

        if (check.docOverflow) {
          overflowIssues.push(`${vp.name} ${route}: scrollWidth=${check.scrollWidth} > innerWidth=${check.innerWidth}`);
        }
        if (!check.h1Visible && vp.name === 'desktop-1440') {
          missingH1Routes.push(route);
        }
      }
    }

    // 2. Interactive Tests on Desktop 1440
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });

    // Search + Escape key
    await page.getByLabel('Search matches and players').click();
    const searchInput = page.getByPlaceholder('Search matches, players, screens, countries, tournaments...');
    await searchInput.waitFor({ state: 'visible' });
    await searchInput.fill('Dheeraj');
    await page.keyboard.press('Escape');
    const searchStillVisible = await searchInput.isVisible();

    // Theme switching via Settings
    await page.goto(`${BASE_URL}/settings`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Dark Mode' }).click();
    const isDarkAfterClick = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    const storedDark = await page.evaluate(() => localStorage.getItem('krikbuzz-theme'));
    await page.getByRole('button', { name: 'Light Mode' }).click();
    const isDarkAfterLight = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.getByRole('button', { name: 'System Default' }).click();
    const storedSystem = await page.evaluate(() => localStorage.getItem('krikbuzz-theme'));

    // Filters on Home & Domestic
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Domestic/i }).click();
    const homeFilterText = await page.locator('main').innerText();
    const homeFilterWorks = homeFilterText.includes('Live Now Worldwide (1)');

    // Fan Chat room switching & posting
    await page.goto(`${BASE_URL}/fan-chat`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'ENG vs SA • 2nd Test' }).click();
    const chatEmptyVisible = await page.getByText(/No messages in ENG vs SA/i).isVisible();
    await page.getByPlaceholder('Write a local demo fan message...').fill('Playwright QA test message');
    await page.getByRole('button', { name: 'Send' }).click();
    const chatMsgVisible = await page.getByText('Playwright QA test message').isVisible();

    // Automatic Ball-by-Ball updates on /live-matches
    await page.goto(`${BASE_URL}/live-matches`, { waitUntil: 'domcontentloaded' });
    const initialCommentaryHeader = await page.getByRole('heading', { name: /Ball-by-Ball Commentary/i }).innerText();
    const initialCountMatch = initialCommentaryHeader.match(/\((\d+) Simulated Deliveries\)/);
    const initialDeliveriesCount = initialCountMatch ? Number(initialCountMatch[1]) : 0;

    // Wait up to 16 seconds for variable demo interval to emit at least 1 automatic delivery
    await page.waitForFunction(
      (prevCount) => {
        const headings = Array.from(document.querySelectorAll('h3'));
        const h = headings.find((el) => el.textContent && el.textContent.includes('Ball-by-Ball Commentary'));
        if (!h || !h.textContent) return false;
        const m = h.textContent.match(/\((\d+) Simulated Deliveries\)/);
        return m ? Number(m[1]) > prevCount : false;
      },
      initialDeliveriesCount,
      { timeout: 17000 },
    );
    const updatedCommentaryHeader = await page.getByRole('heading', { name: /Ball-by-Ball Commentary/i }).innerText();
    const updatedCountMatch = updatedCommentaryHeader.match(/\((\d+) Simulated Deliveries\)/);
    const updatedDeliveriesCount = updatedCountMatch ? Number(updatedCountMatch[1]) : 0;

    // Verify no manual "+ Next Ball" button exists
    const nextBallBtnCount = await page.getByRole('button', { name: /\+ Next Ball/i }).count();

    console.log(
      JSON.stringify(
        {
          routesTested: ALL_28_ROUTES.length,
          viewportsTested: VIEWPORTS.map((v) => v.name),
          pageErrors,
          consoleErrors,
          localFailedRequests,
          externalFailedRequestsCount: externalFailedRequests.length,
          overflowIssues,
          missingH1Routes,
          interactive: {
            searchClosesOnEscape: !searchStillVisible,
            themeDarkApplied: isDarkAfterClick && storedDark === 'dark',
            themeLightApplied: !isDarkAfterLight,
            themeSystemPersisted: storedSystem === 'system',
            homeFilterWorks,
            fanChatRoomSwitchAndPost: chatEmptyVisible && chatMsgVisible,
            ballByBallAutoUpdated: updatedDeliveriesCount > initialDeliveriesCount,
            initialDeliveriesCount,
            updatedDeliveriesCount,
            manualNextBallButtonRemoved: nextBallBtnCount === 0,
          },
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
