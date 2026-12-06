import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { ContactModalProvider } from './ContactModal';
import { useContactModal } from './contactModalContext';
import { ContactForm } from './ContactForm';
import { PLAN_MONTHS, describeMonthlyPlan, parsePackagePrice } from './paymentPlans';

import {
  SITE_URL,
  BOOKING_URL,
  BOOKING_EMBED_URL,
  GBP_URL,
  BUSINESS_LOCATION,
  BUSINESS_HOURS,
  BUSINESS_ADDRESS,
  BUSINESS_GEO,
  PHONE_NUMBER,
  PHONE_DISPLAY,
  WHATSAPP_URL,
  MAP_EMBED_URL,
  locationAreas,
  categories,
  tools,
  imageTools,
  TOOL_ICONS,
  siteImages,
  BLOG_CATEGORIES,
  BLOG_POSTS,
  slugify,
  resourceGuides,
  servicePages,
  STATIC_PAGES,
} from './siteData';

const ImageToolWorkspace = lazy(() => import('./ImageTools').then((m) => ({ default: m.ImageToolWorkspace })));

const navItems = [
  ['Home', '/'],
  ['Services', '/services'],
  ['Portfolio', '/portfolio'],
  ['Pricing', '/pricing'],
  ['Free Tools', '/free-tools'],
];

// The place data behind the /areas pages is large, so it is loaded only when one of those pages
// is opened (main.jsx preloads it for a direct visit; the server render sets it up front).
let geo = null;
// eslint-disable-next-line react-refresh/only-export-components
export function setGeoModule(module) {
  geo = module;
}

function GeoLoadingPage() {
  return <Section><p>Loading…</p></Section>;
}

function App() {
  const [path, setPath] = useState(normalizePath(window.location.pathname));
  const [geoReady, setGeoReady] = useState(Boolean(geo));

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // geoReady is not read here but must re-run the lookup once the area data has loaded.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const route = useMemo(() => resolveRoute(path), [path, geoReady]);
  usePageMeta(route.meta);

  useEffect(() => {
    if (!route.needsGeo) return;
    import('./geoPages').then((module) => {
      setGeoModule(module);
      setGeoReady(true);
    });
  }, [route.needsGeo]);

  const navigate = (href) => {
    if (href.startsWith('http') || href.startsWith('mailto:')) return;
    const next = new URL(href, window.location.origin);
    window.history.pushState({}, '', href);
    setPath(normalizePath(next.pathname));
    if (next.hash) {
      window.setTimeout(() => {
        document.querySelector(next.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 0);
      return;
    }
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });
  };

  return (
    <ContactModalProvider>
      <div className="app-shell">
        <Header navigate={navigate} path={path} />
        <main>
          <route.Component navigate={navigate} route={route} />
        </main>
        <Footer navigate={navigate} />
        <StickyMobileCTA />
        <CookieNotice navigate={navigate} />
      </div>
    </ContactModalProvider>
  );
}

const COOKIE_NOTICE_KEY = 'dean-da-dev-cookie-notice-dismissed';

function CookieNotice({ navigate }) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(COOKIE_NOTICE_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(COOKIE_NOTICE_KEY, '1');
    } catch {
      // ignore — worst case the notice reappears next visit
    }
    setDismissed(true);
  };

  return (
    <div className="cookie-notice" role="dialog" aria-label="Cookie notice">
      <p>
        This site does not use tracking or advertising cookies. Embedded content (Google Maps, the booking widget) may set its own cookies —
        see the <a href="/privacy-policy" onClick={(event) => handleLink(event, '/privacy-policy', navigate)}>Privacy Policy</a> for details.
      </p>
      <button type="button" className="button button-secondary cookie-notice-dismiss" onClick={dismiss}>Got it</button>
    </div>
  );
}

function StickyMobileCTA() {
  return (
    <div className="sticky-mobile-cta" aria-label="Quick contact">
      <a className="sticky-mobile-cta-link" href={`tel:${PHONE_NUMBER}`}>Call</a>
      <a className="sticky-mobile-cta-link" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a className="sticky-mobile-cta-link primary" href={BOOKING_URL}>Book a call</a>
    </div>
  );
}

function normalizePath(value) {
  const clean = value.replace(/\/+$/, '');
  return clean || '/';
}

function resolveRoute(path) {
  const service = servicePages.find((page) => page.path === path);
  if (service) {
    return {
      Component: ServiceLandingPage,
      service,
      meta: { title: service.title, description: service.description, path, schema: servicePageSchema(service) },
    };
  }
  if (path === '/tools') {
    return {
      Component: ImageToolsHubPage,
      meta: {
        title: 'Free Business & Website Tools | dean-da-dev',
        description: 'Free tools from dean-da-dev to compress images, convert files, check website assets, and improve your online presence. No sign-up, no watermark, no hidden paywall.',
        path,
        schema: imageToolsHubSchema(),
      },
    };
  }

  const imageToolMatch = imageTools.find((item) => item.path === path);
  if (imageToolMatch) {
    return {
      Component: ImageToolPage,
      tool: imageToolMatch,
      meta: metaForImageTool(imageToolMatch),
    };
  }

  const toolMatch = tools.find((item) => item.path === path);
  if (toolMatch) {
    return {
      Component: ToolPage,
      tool: toolMatch,
      meta: metaForTool(toolMatch),
    };
  }

  const categoryMatch = categories.find((item) => `/${item.slug}` === path);
  if (categoryMatch) {
    return {
      Component: CategoryPage,
      category: categoryMatch,
      meta: {
        title: `${categoryMatch.label} Tools | Free Online Tools | Dean Da Dev`,
        description: categoryMatch.intro,
        path,
        schema: collectionSchema(categoryMatch.label, categoryTools(categoryMatch.slug)),
      },
    };
  }

  if (!geo && (path === '/areas' || path.startsWith('/areas/'))) {
    return { Component: GeoLoadingPage, needsGeo: true, meta: { title: 'Areas Covered | Web Design London & England | Dean Da Dev', description: 'Website design for businesses across London and England.', path } };
  }

  if (path === '/areas') {
    return {
      Component: LocationsHubPage,
      meta: {
        title: 'Areas Covered | Web Design London & England | Dean Da Dev',
        description: 'Website design for businesses in every London borough and area, plus towns, counties and regions across England. Based in Stratford, from £249.',
        path,
        schema: { '@context': 'https://schema.org', '@graph': [websiteSchema(), localBusinessSchema(['London', 'England', ...locationAreas.map((area) => area.name)]), breadcrumbSchema([['Home', '/'], ['Areas', '/areas']])] },
      },
    };
  }

  if (path.startsWith('/areas/')) {
    geo.buildGeoIndex(locationAreas);
    const geoPage = geo.getGeoPage(path);
    if (geoPage) {
      return { Component: GeoPage, geoPage, meta: { title: geoPage.title, description: geoPage.description, path, schema: geoPageSchema(geoPage) } };
    }
  }

  const guideMatch = resourceGuides().find((guide) => guide.path === path);
  if (guideMatch) {
    return {
      Component: GuidePage,
      guide: guideMatch,
      meta: {
        title: `${guideMatch.title} | Dean Da Dev Resources`,
        description: guideMatch.description,
        path,
        schema: articleSchema(guideMatch),
      },
    };
  }

  const blogMatch = BLOG_POSTS.find((post) => post.path === path);
  if (blogMatch) {
    return {
      Component: BlogPostPage,
      post: blogMatch,
      meta: metaForBlogPost(blogMatch),
    };
  }

  if (path === '/blog') {
    return {
      Component: BlogPage,
      meta: {
        title: 'Web Design Blog | dean-da-dev',
        description: 'Helpful web design tips, website speed advice, SEO guidance, and business website ideas from dean-da-dev.',
        path,
        schema: blogCollectionSchema(),
      },
    };
  }

  const routes = {
    '/': [HomePage, 'Affordable Web App Developer UK | Dean Da Dev', 'Custom web apps from £699 and professional websites from £249, with 12 months of support included. Work directly with a UK developer from brief to launch.'],
    '/about': [AboutPage, 'About Dean Da Dev | UK Web, App and AI Developer', 'Meet Dean Da Dev, a UK full-stack developer building websites, apps, AI tools, and automation for growing businesses.'],
    '/services': [ServicesPage, 'App, Web and AI Development Services UK', 'Professional apps, websites, AI tools, automation, dashboards, and business tool development services for UK businesses.'],
    '/portfolio': [PortfolioPage, 'Portfolio | Live Websites and Apps by Dean Da Dev', 'Explore live web, app, ecommerce, and AI projects built and launched by Dean Da Dev.'],
    '/pricing': [PricingPage, 'Web & App Development Pricing UK | 12 Months Support Included', 'Websites from £249 and custom web apps from £699. Pay in full or over 12 months, with 12 months of support and minor updates included.'],
    '/contact': [DiscoveryCallPage, 'Contact dean-da-dev | Start Your Website Project', 'Contact dean-da-dev to discuss a premium, mobile-friendly website, booking system, free tool, app, or business automation project.'],
    '/DiscoveryCall': [DiscoveryCallPage, 'Book a Discovery Call | Dean Da Dev', 'Book a discovery call with Dean Da Dev to discuss a website, app, AI tool, dashboard, or automation project.'],
    '/resources': [ResourcesPage, 'Resources | Website, SEO and Software Guides', 'Helpful guides that support the free tools and help businesses plan better digital projects.'],
    '/free-tools': [ToolsHubPage, 'Free Developer, SEO, AI and Business Tools | Dean Da Dev', 'A premium collection of free online tools for businesses, marketers, designers, and developers.'],
    '/templates': [TemplatesPage, 'Templates | Dean Da Dev', 'Practical website, SEO, project, invoice, and quote templates for growing businesses.'],
    '/privacy-policy': [PrivacyPolicyPage, 'Privacy Policy | Dean Da Dev', 'How Dean Da Dev collects, uses, and protects information submitted through this website.'],
    '/terms': [TermsPage, 'Terms & Conditions | Dean Da Dev', 'Terms and conditions for using the free tools and for commissioning project work from Dean Da Dev.'],
  };

  const selected = routes[path] || routes['/'];
  const schema = path === '/'
    ? { '@context': 'https://schema.org', '@graph': [websiteSchema(), localBusinessSchema(locationAreas.map((area) => area.name)), faqSchema(HOME_FAQS)] }
    : path === '/pricing'
      ? pricingSchema()
      : path === '/services'
        ? { '@context': 'https://schema.org', '@graph': [websiteSchema(), faqSchema(SERVICES_FAQS)] }
        : path === '/free-tools'
          ? { '@context': 'https://schema.org', '@graph': [websiteSchema(), faqSchema(HUB_FAQS)] }
          : websiteSchema();
  return {
    Component: selected[0],
    meta: { title: STATIC_PAGES.find((page) => page.path === path)?.title || selected[1], description: STATIC_PAGES.find((page) => page.path === path)?.description || selected[2], path, schema },
  };
}

function usePageMeta(meta) {
  useEffect(() => {
    const title = meta.title;
    const description = meta.description;
    const url = `${SITE_URL}${meta.path === '/' ? '/' : meta.path}`;
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:image', `${SITE_URL}/images/logo.png`);
    upsertMeta('name', 'twitter:card', 'summary');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', `${SITE_URL}/images/logo.png`);
    upsertCanonical(url);
    upsertSchema(meta.schema || websiteSchema());
  }, [meta]);
}

function upsertMeta(attr, key, content) {
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href) {
  let tag = document.head.querySelector('link[rel="canonical"]');
  if (!tag) {
    tag = document.createElement('link');
    tag.setAttribute('rel', 'canonical');
    document.head.appendChild(tag);
  }
  tag.setAttribute('href', href);
}

function upsertSchema(schema) {
  let tag = document.head.querySelector('#page-schema');
  if (!tag) {
    tag = document.createElement('script');
    tag.id = 'page-schema';
    tag.type = 'application/ld+json';
    document.head.appendChild(tag);
  }
  tag.textContent = JSON.stringify(schema);
}

function metaForTool(item) {
  return {
    title: item.title,
    description: item.description,
    path: item.path,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        breadcrumbSchema([
          ['Home', '/'],
          ['Free Tools', '/free-tools'],
          [item.name, item.path],
        ]),
        softwareSchema(item),
        faqSchema(item.faqs),
      ],
    },
  };
}

function Header({ navigate, path }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const openContactModal = useContactModal();

  const navigateFromMenu = (event, href) => {
    handleLink(event, href, navigate);
    setMenuOpen(false);
  };

  return (
    <header className="site-header">
      <a className="brand" href="/" onClick={(event) => navigateFromMenu(event, '/')} aria-label="Dean Da Dev home">
        <img src="/images/logo.png" alt="Dean Da Dev logo" className="brand-logo" />
        <span>Dean Da Dev</span>
      </a>
      <nav className="desktop-nav" aria-label="Main navigation">
        {navItems.map(([label, href]) => (
          <a className={path === href ? 'active' : ''} href={href} onClick={(event) => handleLink(event, href, navigate)} key={href}>
            {label}
          </a>
        ))}
      </nav>
      <button className="button button-primary button-small header-cta" type="button" onClick={openContactModal}>Get a quote</button>
      <button
        className={`mobile-menu-button ${menuOpen ? 'is-open' : ''}`}
        type="button"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="mobile-menu"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span />
        <span />
        <span />
      </button>
      <div className={`mobile-menu ${menuOpen ? 'is-open' : ''}`} id="mobile-menu">
        <nav aria-label="Mobile navigation">
          {navItems.map(([label, href]) => (
            <a className={path === href ? 'active' : ''} href={href} onClick={(event) => navigateFromMenu(event, href)} key={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="mobile-menu-actions">
          <button type="button" className="button button-primary" onClick={openContactModal}>Get an honest scope estimate</button>
          <a className="button button-secondary" href={BOOKING_URL}>Book a call</a>
        </div>
      </div>
    </header>
  );
}

// Directory badges, shown in the site footer. Each directory below asks for its badge in
// return for a listing or a dofollow link; add a row when a new one is required.
const FOOTER_BADGES = [
  { name: 'TechBehemoths', href: 'https://techbehemoths.com/company/dean-da-dev', image: '/images/tb-verified-logo.svg', alt: 'TechBehemoths Verification', width: 123, height: 40, verification: true },
  { name: 'Startup Fame', href: 'https://startupfa.me/s/dean-da-dev?utm_source=www.dean-da-dev.co.uk', image: 'https://startupfa.me/badge?t=classic&theme=default', alt: 'Dean Da Dev - Featured on Startup Fame', width: 171, height: 54 },
  { name: 'Fazier', href: 'https://fazier.com', image: 'https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=launched&theme=light', alt: 'Fazier badge', width: 120, height: 40 },
  { name: 'Neeed Directory', href: 'https://neeed.directory/products/dean-da-dev-free-tools-hub?utm_source=dean-da-dev-free-tools-hub', image: 'https://neeed.directory/badges/neeed-badge-light.svg', alt: 'Featured on neeed.directory', width: 139, height: 40 },
  { name: 'Twelve Tools', href: 'https://twelve.tools', image: 'https://twelve.tools/badge2-dark.svg', alt: 'Featured on Twelve Tools', width: 148, height: 40 },
  { name: 'Findly', href: 'https://findly.tools/dean-da-dev-free-tools-hub?utm_source=dean-da-dev-free-tools-hub', image: 'https://findly.tools/badges/findly-tools-badge-light.svg', alt: 'Featured on Findly.tools', width: 175, height: 55 },
  { name: 'Uno Directory', href: 'https://uno.directory', image: 'https://uno.directory/uno-directory.svg', alt: 'Listed on Uno Directory', width: 120, height: 30 },
  { name: 'ToolDirs', href: 'https://tooldirs.com', image: 'https://tooldirs.com/badge/badge_light.svg', alt: 'Featured on ToolDirs', width: 200, height: 54 },
  { name: 'SaaSFame', href: 'https://saasfame.com/item/dean-da-dev-free-tools-hub', image: 'https://saasfame.com/badge-light.svg', alt: 'Featured on saasfame.com', width: 170, height: 54 },
  { name: 'SaaSCity', href: 'https://saascity.io', image: 'https://saascity.io/badges/featured-light.svg', alt: 'Featured on SaaSCity', width: 150, height: 54 },
  { name: 'PeerPush', href: 'https://peerpush.com/p/dean-da-dev-free-tools-hub', image: 'https://peerpush.com/p/dean-da-dev-free-tools-hub/badge.png', alt: 'Dean Da Dev Free Tools Hub on PeerPush', width: 230, height: 65 },
  { name: 'ToolFame', href: 'https://toolfame.com/item/dean-da-dev-free-tools-hub', image: 'https://toolfame.com/badge-light.svg', alt: 'Featured on toolfame.com', width: 170, height: 54 },
  { name: 'DeepLaunch', href: 'https://deeplaunch.io', image: 'https://deeplaunch.io/badge/badge_light.svg', alt: 'Featured on DeepLaunch.io', width: 200, height: 54 },
  { name: 'Smol Launch', href: 'https://smollaunch.com', image: 'https://smollaunch.com/badges/featured.svg', alt: 'Dean Da Dev Free Tools Hub — Featured on Smol Launch', width: 250, height: 60 },
  { name: 'Nick Launches', href: 'https://nicklaunches.com/products/dean-da-dev-free-tools-hub/', image: 'https://nicklaunches.com/badges/featured.png', alt: 'Dean Da Dev Free Tools Hub on Nick Launches', width: 244, height: 56 },
];

// The strip never moves by itself: visitors scroll it by hand (swipe, scrollbar or the arrow buttons).
function FooterBadgeCarousel() {
  const viewport = useRef(null);
  const step = (direction) => {
    const node = viewport.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.8, behavior: 'smooth' });
  };
  return (
    <div className="footer-carousel" role="region" aria-label="Directories featuring Dean Da Dev">
      <div className="footer-carousel-head">
        <p className="footer-carousel-title">Featured on</p>
        <div className="footer-carousel-buttons">
          <button type="button" aria-label="Scroll badges left" onClick={() => step(-1)}>‹</button>
          <button type="button" aria-label="Scroll badges right" onClick={() => step(1)}>›</button>
        </div>
      </div>
      <div className="footer-carousel-viewport" ref={viewport} tabIndex={0}>
        <ul className="footer-carousel-track">
          {FOOTER_BADGES.map((badge) => (
            <li key={badge.name}>
              <a href={badge.href} target="_blank" rel="noopener" {...(badge.verification ? { 'data-techbehemoths-verification': '' } : {})}>
                <img src={badge.image} width={badge.width} height={badge.height} alt={badge.alt} loading="lazy" decoding="async" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Footer({ navigate }) {
  const openContactModal = useContactModal();
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <div className="brand footer-brand"><img src="/images/logo.png" alt="Dean Da Dev logo" className="brand-logo" /><span>Dean Da Dev</span></div>
          <p>Free tools for useful traffic. Professional builds for businesses that want the real thing shipped properly.</p>
        </div>
        <div>
          <h3>Platform</h3>
          {['/free-tools', '/resources', '/services', '/pricing', '/areas'].map((href) => (
            <a href={href} onClick={(event) => handleLink(event, href, navigate)} key={href}>{labelForPath(href)}</a>
          ))}
        </div>
        <div>
          <h3>Tool Categories</h3>
          {categories.map((category) => (
            <a href={`/${category.slug}`} onClick={(event) => handleLink(event, `/${category.slug}`, navigate)} key={category.slug}>{category.label}</a>
          ))}
        </div>
        <div>
          <h3>Hire Dean</h3>
          <a href={BOOKING_URL}>Book a discovery call</a>
          <button type="button" className="footer-link-button" onClick={openContactModal}>Request a quote</button>
          <a href="/portfolio" onClick={(event) => handleLink(event, '/portfolio', navigate)}>View portfolio</a>
          <a href="https://www.instagram.com/deanda.dev" target="_blank" rel="noopener noreferrer" aria-label="Dean Da Dev on Instagram">Instagram @deanda.dev</a>
          <a href={GBP_URL} target="_blank" rel="noopener noreferrer">View on Google</a>
        </div>
        <div>
          <h3>Contact</h3>
          <a href="/contact" onClick={(event) => handleLink(event, '/contact', navigate)}>Contact</a>
          <a href={`tel:${PHONE_NUMBER}`}>{PHONE_DISPLAY}</a>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <p className="footer-meta-item">{BUSINESS_LOCATION}</p>
          <p className="footer-meta-item">{BUSINESS_HOURS}</p>
          <a href="/privacy-policy" onClick={(event) => handleLink(event, '/privacy-policy', navigate)}>Privacy Policy</a>
          <a href="/terms" onClick={(event) => handleLink(event, '/terms', navigate)}>Terms & Conditions</a>
        </div>
      </div>
      <FooterBadgeCarousel />
      <p className="footer-meta">© {new Date().getFullYear()} Dean Da Dev. UK app development, web development, AI tools, dashboards, and automation.</p>
    </footer>
  );
}

function handleLink(event, href, navigate) {
  if (href.startsWith('http') || href.startsWith('mailto:')) return;
  if (href.startsWith('#')) {
    event.preventDefault();
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  event.preventDefault();
  navigate(href);
}

function labelForPath(path) {
  return path.replace('/', '').split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ') || 'Home';
}

function HomePage({ navigate }) {
  const openContactModal = useContactModal();

  return (
    <>
      <Hero
        eyebrow="Freelance developer · London · UK-wide"
        title="Custom websites and web apps for UK businesses."
        copy="Websites from £249 and working web apps from £699. Work directly with a UK developer who handles the design, build, testing and launch."
        primary={['Get an honest scope estimate', '#project-enquiry']}
        secondary={['View live work', '/portfolio']}
        primaryAction={openContactModal}
        navigate={navigate}
      />
      <SocialProofBanner />
      <ImageFeatureSection />
      <Section>
        <SectionHeader eyebrow="What I build" title="A practical build partner for small businesses and founders." copy="Start lean, validate quickly, and ship something real: a website that gets enquiries, an app MVP, or a focused tool that saves time." />
        <div className="value-grid">
          {[
            ['Websites from £249', 'Professional, mobile-optimised websites with clear messaging, contact flows, and SEO foundations.'],
            ['Working web apps from £699', 'Production-ready apps for booking flows, customer portals, dashboards, AI products, and early-stage ideas.'],
            ['Simple tools from £399', 'Calculators, generators, dashboards, automations, intake forms, and focused tools that solve one clear business problem.'],
          ].map(([title, copy]) => (
            <div className="value-card" key={title}>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          ))}
        </div>
        <div className="center-gap">
          <Button href="/pricing" navigate={navigate}>Explore pricing</Button>
        </div>
      </Section>
      <ServicesSnapshot />
      <ServiceDirectory navigate={navigate} />
      <Section tone="dark" className="home-tools-bridge">
        <SectionHeader eyebrow="Free Tools" title="Planning something yourself first?" copy="Use the free tools to shape your idea, then come back when you need the production version built properly." />
        <div className="center-gap">
          <Button href="/free-tools" navigate={navigate}>Browse free tools</Button>
        </div>
      </Section>
      <Section>
        <SectionHeader eyebrow="FAQ" title="Questions before you get in touch." />
        <FAQList faqs={HOME_FAQS} />
      </Section>
      <Section tone="dark">
        <div id="project-enquiry" className="anchor-target" />
        <SectionHeader eyebrow="Get in touch" title="Send a message or find Dean Da Dev on Google." copy="Prefer to write instead of booking a call? Send the details below." />
        <div className="contact-page-layout">
          <ContactForm title="Send a message" copy="Tell me a bit about what you need — I'll reply personally, usually within a day." />
          <aside className="mini-panel">
            <h2>Dean Da Dev</h2>
            <p>Based in {BUSINESS_LOCATION}, working with businesses across the UK.</p>
            <p>{BUSINESS_HOURS}</p>
            <p>
              Also serving{' '}
              {locationAreas.filter((a) => a.slug !== 'stratford').map((area, index, arr) => (
                <span key={area.slug}>
                  <a href={`/areas/${area.slug}`} onClick={(event) => handleLink(event, `/areas/${area.slug}`, navigate)}>{area.name}</a>
                  {index < arr.length - 1 ? ', ' : ''}
                </span>
              ))}
              .
            </p>
            <p><a href={`tel:${PHONE_NUMBER}`}>{PHONE_DISPLAY}</a> · <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp</a></p>
            <a className="button button-secondary" href={GBP_URL} target="_blank" rel="noopener noreferrer">View on Google</a>
            <div className="map-embed-wrap">
              <iframe
                title="Dean Da Dev location map"
                src={MAP_EMBED_URL}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </aside>
        </div>
      </Section>
      <LeadCTA />
    </>
  );
}

const HOME_FAQS = [
  { q: 'How much does a website or app cost?', a: 'Websites start from £249, simple tools from £399, and working web apps from £699. Every project gets a fixed price and scope agreed up front — see the pricing page for a full breakdown.' },
  { q: 'How long does a project take?', a: 'Most website builds take 1–3 weeks. Focused tools can take 3–7 days, and many properly scoped starter web apps launch in 1–2 weeks. Larger platforms take longer depending on integrations and complexity.' },
  { q: 'Do you work with businesses outside London?', a: `Yes. Dean Da Dev is based in ${BUSINESS_LOCATION} but works remotely with businesses across the whole UK — location is never a barrier to starting a project.` },
  { q: 'What happens on a discovery call?', a: "It's a short, no-obligation conversation about what you're trying to build, your budget, and your timeline. You'll leave with a clear next step, whether that's a quote or just some honest advice." },
  { q: 'Do I own the finished website, app, or tool?', a: 'Yes. Once a project is paid for, the code, design, and any accounts set up for it belong to you.' },
];

function Hero({ eyebrow, title, copy, primary, secondary, navigate, primaryAction, compact = false }) {
  return (
    <section className={`hero${compact ? ' hero-compact' : ''}`}>
      <div className="hero-bg" />
      <div className="hero-content">
        <div className="founder-chip">
          <img src="/images/dean.webp" alt="Dean Burt, founder of Dean Da Dev" />
          <span>Built by Dean Burt</span>
        </div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="hero-copy">{copy}</p>
        <div className="button-row">
          {primaryAction
            ? <button type="button" className="button button-primary" onClick={primaryAction}>{primary[0]}</button>
            : <Button href={primary[1]} navigate={navigate}>{primary[0]}</Button>}
          <Button href={secondary[1]} variant="secondary" navigate={navigate}>{secondary[0]}</Button>
        </div>
        <div className="trust-strip" aria-label="Key credentials">
          {['9 live apps shipped', 'UK-based developer', 'Fixed-price guarantee', 'Free, no-obligation consultation', 'Fast, scope-based delivery'].map((item) => <span key={item}>{item}</span>)}
        </div>
      </div>
    </section>
  );
}

function Section({ children, tone = 'light', className = '' }) {
  return <section className={`section section-${tone} ${className}`}><div className="section-inner">{children}</div></section>;
}

function SectionHeader({ eyebrow, title, copy }) {
  return (
    <div className="section-header">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {copy && <p>{copy}</p>}
    </div>
  );
}

function Button({ href, children, variant = 'primary', navigate }) {
  return <a className={`button button-${variant}`} href={href} onClick={(event) => navigate && handleLink(event, href, navigate)}>{children}</a>;
}

function ImageFeatureSection() {
  const featureImages = [
    [siteImages.professionalWorkspace, 'Discovery', 'Turn business goals into a clear build plan.'],
    [siteImages.techWork, 'Development', 'Design, build, test, and refine with care.'],
    [siteImages.performance, 'Launch', 'Measure performance and improve after release.'],
  ];

  return (
    <section className="image-feature-section">
      <div className="image-feature-inner">
        <div className="image-feature-media">
          {featureImages.map(([image, label, copy]) => (
            <figure className="image-feature-card" key={image.src}>
              <img src={image.src} alt={image.alt} loading="lazy" />
              <figcaption>
                <strong>{label}</strong>
                <span>{copy}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="image-feature-copy">
          <p className="eyebrow">Plan, build, launch</p>
          <h2>Proper websites and apps start with a clear business conversation.</h2>
          <p>Before a build starts, the goal is mapped around the customer journey, content, conversion points, and the simplest version that can ship well.</p>
          <div className="image-feature-points">
            {['Discovery before design', 'UX planning before code', 'Launch support after build'].map((item) => <span key={item}>{item}</span>)}
          </div>
        </div>
      </div>
    </section>
  );
}

function ToolGrid({ tools: items, navigate }) {
  return (
    <div className="tool-grid">
      {items.map((item) => (
        <a className="tool-card" href={item.path} onClick={(event) => handleLink(event, item.path, navigate)} key={item.slug}>
          <span>{item.primaryCategory}</span>
          <h3>{item.name}</h3>
          <p>{item.short}</p>
          <strong>Open tool</strong>
        </a>
      ))}
    </div>
  );
}

function ToolFilter({ activeCategory, onChange, includeAll = true, navigate }) {
  const options = [...(includeAll ? [{ slug: 'all', label: 'All', count: tools.length }] : []), ...categories.map((category) => ({
    ...category,
    count: categoryTools(category.slug).length,
  }))];

  return (
    <div className="tool-filter" aria-label="Filter tools by category">
      {options.map((option) => (
        <button
          className={activeCategory === option.slug ? 'active' : ''}
          type="button"
          onClick={() => (navigate ? navigate(option.slug === 'all' ? '/free-tools' : `/${option.slug}`) : onChange(option.slug))}
          key={option.slug}
          aria-pressed={activeCategory === option.slug}
          aria-label={`Show ${option.label} tools`}
        >
          <span>{option.label}</span>
          <strong>{option.count}</strong>
        </button>
      ))}
    </div>
  );
}

function ToolsHubPage({ navigate }) {
  const [activeCategory, setActiveCategory] = useState('business-tools');
  const filteredTools = categoryTools(activeCategory);
  const activeLabel = `${categories.find((category) => category.slug === activeCategory)?.label} Tools`;

  return (
    <>
      <Hero
        eyebrow="Free Tools"
        title="Free AI, SEO, developer, and business tools for sharper projects."
        copy="Use the tools, learn from the guides, and bring Dean Da Dev in when you need a production-grade build."
        primary={['Start with calculators', '/business-tools']}
        secondary={['Book a discovery call', BOOKING_URL]}
        navigate={navigate}
      />
      <Section tone="dark">
        <SectionHeader eyebrow={activeLabel} title="Choose one tool type at a time." copy="Use the filter to switch between AI, SEO, developer, business, design, performance, accessibility, and security tools without scrolling through everything at once." />
        <ToolFilter activeCategory={activeCategory} onChange={setActiveCategory} includeAll={false} />
        <ToolGrid tools={filteredTools} navigate={navigate} />
      </Section>
    </>
  );
}

const HUB_BENEFITS = [
  ['🆓', 'Free to Use', 'Every tool on this page is completely free. No hidden costs, no premium tier.'],
  ['🔐', 'No Sign-Up', 'No account needed. Open a tool, use it, leave. No email required.'],
  ['💧', 'No Watermark', 'Your files come back clean. No branding, no stamps added.'],
  ['⚡', 'Fast & Simple', 'Tools load fast and stay out of the way. Upload, convert, download.'],
  ['🌐', 'Built for Website Speed', 'Compression and conversion tools designed with web performance in mind.'],
  ['🏢', 'Useful for Business', 'File tools for businesses that send proposals, publish content, or manage websites.'],
];

const HUB_FAQS = [
  { q: 'Are these tools really free?', a: 'Yes. Every tool on this page is completely free to use with no sign-up, no subscription, and no hidden costs.' },
  { q: 'Do I need to create an account?', a: 'No. There is no account or sign-up required for any tool on this page.' },
  { q: 'Will there be a watermark on my files?', a: 'No. Your converted and compressed files are completely clean. No logos, branding, or watermarks are added.' },
  { q: 'Are my files private?', a: 'Yes. All file processing happens locally in your browser using JavaScript. Your files are never uploaded to any server.' },
  { q: 'Why should I compress images for my website?', a: 'Large images are one of the most common reasons websites load slowly. Compressing images reduces page load time, improves user experience, and can positively affect your Google search ranking.' },
  { q: 'What is WebP?', a: 'WebP is a modern image format developed by Google. It produces files 25–35% smaller than JPG or PNG at similar quality, making it ideal for website images. All modern browsers support WebP.' },
  { q: 'Can dean-da-dev help improve my website?', a: 'Yes. If your website feels slow, outdated, or is not generating enquiries, dean-da-dev can build a professional, mobile-friendly website designed to make your business look credible and attract more customers.' },
  { q: 'Can I use these tools on mobile?', a: 'Yes. All tools are fully responsive and work on phones, tablets, and desktops.' },
];

function ImageToolCard({ tool: item, navigate }) {
  return (
    <a className="image-tool-card" href={item.path} onClick={(e) => handleLink(e, item.path, navigate)}>
      <div className="image-tool-card-icon" aria-hidden="true">{TOOL_ICONS[item.slug] || '🛠️'}</div>
      <h3>{item.name}</h3>
      <p>{item.short}</p>
      <span className="image-tool-card-cta">Use tool →</span>
    </a>
  );
}

const IMAGE_HUB_GROUPS = [
  { slug: 'all', label: 'All' },
  { slug: 'image', label: 'Image' },
  { slug: 'pdf', label: 'PDF & File' },
];

function ImageHubFilter({ activeGroup, onChange, imageOnlyTools, pdfTools }) {
  const counts = { all: imageOnlyTools.length + pdfTools.length, image: imageOnlyTools.length, pdf: pdfTools.length };
  return (
    <div className="tool-filter" aria-label="Filter tools by type">
      {IMAGE_HUB_GROUPS.map((group) => (
        <button
          className={activeGroup === group.slug ? 'active' : ''}
          type="button"
          onClick={() => onChange(group.slug)}
          key={group.slug}
          aria-pressed={activeGroup === group.slug}
          aria-label={`Show ${group.label} tools`}
        >
          <span>{group.label}</span>
          <strong>{counts[group.slug]}</strong>
        </button>
      ))}
    </div>
  );
}

function ImageToolsHubPage({ navigate }) {
  const [activeGroup, setActiveGroup] = useState('all');
  const imageOnlyTools = imageTools.filter((t) =>
    ['image-compressor', 'jpg-to-webp', 'png-to-webp', 'webp-to-png', 'png-to-jpg', 'jpg-to-png', 'image-size-checker'].includes(t.slug)
  );
  const pdfTools = imageTools.filter((t) => ['pdf-compressor', 'image-to-pdf', 'file-size-converter'].includes(t.slug));
  const filteredTools = activeGroup === 'all' ? imageTools : activeGroup === 'image' ? imageOnlyTools : pdfTools;

  return (
    <>
      <section className="tools-hub-hero">
        <div className="hero-bg" />
        <div className="tools-hub-hero-inner">
          <p className="eyebrow">dean-da-dev · Free Tools</p>
          <h1>Free Tools for Faster Websites and Smarter Business Tasks.</h1>
          <p className="tools-hub-hero-copy">Use free tools from dean-da-dev to compress images, convert files, check website assets, and improve your online presence. No sign-up, no watermark, no hidden paywall.</p>
          <div className="button-row">
            <Button href="#tools" navigate={navigate}>Start Using Tools</Button>
            <Button href="/services" variant="secondary" navigate={navigate}>View Web Design Services</Button>
          </div>
          <div className="tools-hub-badges">
            {['Free to use', 'No sign-up', 'No watermark', 'Browser-based', 'Privacy-friendly'].map((b) => (
              <span className="tool-badge" key={b}>{b}</span>
            ))}
          </div>
        </div>
      </section>

      <Section tone="dark" className="anchor-section">
        <div id="tools" />
        <SectionHeader eyebrow="Image & File Tools" title="Compress, convert, and check images and files for your website." copy="Everything runs directly in your browser. Your files never leave your device." />
        <ImageHubFilter activeGroup={activeGroup} onChange={setActiveGroup} imageOnlyTools={imageOnlyTools} pdfTools={pdfTools} />
        <div className="image-tools-grid">
          {filteredTools.map((t) => <ImageToolCard key={t.slug} tool={t} navigate={navigate} />)}
        </div>
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="Developer & SEO Tools" title="More free tools for building better websites." copy="Dean Da Dev also offers a full suite of free developer, SEO, AI, and business tools." />
        <div className="image-tools-grid">
          {tools.slice(0, 6).map((t) => (
            <a className="image-tool-card" href={t.path} onClick={(e) => handleLink(e, t.path, navigate)} key={t.slug}>
              <div className="image-tool-card-icon" aria-hidden="true">🛠️</div>
              <h3>{t.name}</h3>
              <p>{t.short}</p>
              <span className="image-tool-card-cta">Open tool →</span>
            </a>
          ))}
        </div>
        <div className="center-gap">
          <Button href="/free-tools" navigate={navigate}>See all developer &amp; SEO tools</Button>
        </div>
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="Why Use These Tools" title="Built for businesses, developers, and website owners." copy="No account needed. No watermarks. Files stay on your device." />
        <div className="benefits-grid">
          {HUB_BENEFITS.map(([icon, title, copy]) => (
            <div className="benefit-card" key={title}>
              <div className="benefit-icon" aria-hidden="true">{icon}</div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="Website Performance" title="Why file size matters for your website." />
        <div className="speed-education">
          <p>Large images and oversized files are one of the most common reasons small business websites feel slow. When a visitor lands on a slow page, they often leave before it finishes loading — and that hurts both your enquiry rate and your Google ranking.</p>
          <p>Compressing images, converting to modern formats like WebP, and keeping assets lightweight can significantly improve your website's performance. Google uses page speed as a ranking factor. Faster websites hold visitors' attention longer, which means more enquiries and more sales.</p>
          <p>As a rough guide: most website images should be under 200 KB. Use WebP format where possible. Keep PDFs compact for email and download links. These are small changes that make a real difference.</p>
          <div className="speed-tips">
            {[
              ['📷', 'Images', 'Aim for under 200 KB per image. Use WebP format for the web.'],
              ['📄', 'PDFs', 'Compress PDFs before using them as email attachments or downloads.'],
              ['🌐', 'Performance', 'Faster pages rank better and convert better. Start with your images.'],
            ].map(([icon, label, copy]) => (
              <div className="speed-tip" key={label}>
                <span aria-hidden="true">{icon}</span>
                <div><strong>{label}</strong><p>{copy}</p></div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <section className="tools-service-cta">
        <div className="tools-service-cta-inner">
          <p className="eyebrow">Need more than free tools?</p>
          <h2>Build a faster, more professional website with dean-da-dev.</h2>
          <p>If your website feels slow, outdated, or hard to use, dean-da-dev can help you build a premium, mobile-friendly website designed to make your business look professional and get more enquiries.</p>
          <div className="button-row">
            <Button href={BOOKING_URL} navigate={navigate}>Book a free discovery call</Button>
            <Button href="/services" variant="secondary" navigate={navigate}>View web design services</Button>
          </div>
        </div>
      </section>

      <Section>
        <SectionHeader eyebrow="FAQ" title="Common questions about the free tools." />
        <FAQList faqs={HUB_FAQS} />
      </Section>
    </>
  );
}

function ImageToolPage({ route, navigate }) {
  const item = route.tool;
  const related = imageTools.filter((t) => t.slug !== item.slug).slice(0, 3);

  return (
    <>
      <section className="tool-hero">
        <div className="tool-hero-inner">
          <Breadcrumbs items={[['Home', '/'], ['Tools', '/tools'], [item.name, item.path]]} navigate={navigate} />
          <p className="eyebrow">Free Online Tool</p>
          <h1>{item.name}</h1>
          <p>{item.description}</p>
          <div className="tools-hub-badges" style={{ marginTop: 16 }}>
            {['Free to use', 'No sign-up', 'No watermark', 'Browser-based'].map((b) => (
              <span className="tool-badge" key={b}>{b}</span>
            ))}
          </div>
        </div>
      </section>

      <Section className="tool-section">
        <div id="tool" />
        <div className="tool-layout">
          <Suspense fallback={<div className="tool-panel">Loading tool…</div>}>
            <ImageToolWorkspace slug={item.slug} />
          </Suspense>
          <aside className="tool-aside">
            <div className="mini-panel">
              <h2>Need a faster website?</h2>
              <p>Large images slow down websites. dean-da-dev builds professionally optimised websites for UK businesses that load fast and convert visitors into enquiries.</p>
              <Button href={BOOKING_URL}>Book a free call</Button>
            </div>
            <div className="mini-panel">
              <h2>Privacy</h2>
              <p>All file processing happens in your browser. Your files are never uploaded to any server.</p>
            </div>
          </aside>
        </div>
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="Related Tools" title="Keep going with the next useful task." copy="Use these tools together to optimise images and files for your website." />
        <div className="image-tools-grid">
          {related.map((t) => <ImageToolCard key={t.slug} tool={t} navigate={navigate} />)}
        </div>
        <div className="center-gap" style={{ marginTop: 24 }}>
          <Button href="/tools" variant="secondary" navigate={navigate}>See all free tools</Button>
        </div>
      </Section>

      <section className="tools-service-cta">
        <div className="tools-service-cta-inner">
          <p className="eyebrow">Need this built properly?</p>
          <h2>Large images can slow down your website.</h2>
          <p>If your website feels slow or outdated, dean-da-dev can help you build a faster, more professional website — optimised images, clean code, and performance best practices included as standard.</p>
          <Button href={BOOKING_URL} navigate={navigate}>Improve My Website</Button>
        </div>
      </section>

      <Section>
        <SectionHeader eyebrow="FAQ" title={`Questions about the ${item.name.toLowerCase()}.`} />
        <FAQList faqs={item.faqs} />
      </Section>

      <LeadCTA />
    </>
  );
}

function CategoryPage({ route, navigate }) {
  const items = categoryTools(route.category.slug);
  const categoryLabel = ['AI', 'SEO'].includes(route.category.label) ? route.category.label : route.category.label.toLowerCase();
  return (
    <>
      <Hero
        eyebrow={`${route.category.label} Tools`}
        title={`Free ${categoryLabel} tools for better digital work.`}
        copy={route.category.intro}
        primary={['View tools', '#tools']}
        secondary={['Request a custom tool', BOOKING_URL]}
        navigate={navigate}
      />
      <Section className="anchor-section">
        <div id="tools" />
        <SectionHeader eyebrow="Tools" title={`${items.length || 'Selected'} useful ${categoryLabel} tools.`} copy="Built to solve real tasks and point visitors toward professional help when they need it." />
        <ToolFilter activeCategory={route.category.slug} includeAll navigate={navigate} />
        {items.length ? <ToolGrid tools={items} navigate={navigate} /> : <UtilityPanel><p>This category is reserved for future complete tools. Current phase-one tools are available in the hub.</p><Button href="/free-tools" navigate={navigate}>Open Tools Hub</Button></UtilityPanel>}
      </Section>
    </>
  );
}

function ToolPage({ route, navigate }) {
  const item = route.tool;
  const related = relatedTools(item);
  const guides = resourceGuides().filter((guide) => guide.toolPath === item.path);
  return (
    <>
      <section className="tool-hero">
        <div className="tool-hero-inner">
          <Breadcrumbs items={[['Home', '/'], ['Free Tools', '/free-tools'], [item.name, item.path]]} navigate={navigate} />
          <p className="eyebrow">{item.primaryCategory} Tool</p>
          <h1>{item.name}</h1>
          <p>{item.description}</p>
          <div className="button-row">
            <Button href="#tool">Use the tool</Button>
            <Button href={BOOKING_URL} variant="secondary">Hire Dean Da Dev</Button>
          </div>
        </div>
      </section>
      <Section className="tool-section">
        <div id="tool" />
        <div className="tool-layout">
          <ToolWorkspace slug={item.slug} />
          <aside className="tool-aside">
            <div className="mini-panel">
              <h2>Need this built professionally?</h2>
              <p>Dean Da Dev can turn calculators, generators, dashboards, automations, and AI workflows into polished tools for your own business.</p>
              <Button href={BOOKING_URL}>Book a discovery call</Button>
            </div>
            <div className="mini-panel">
              <h2>Best for</h2>
              <ul>
                <li>Planning a new website or app</li>
                <li>Improving SEO and conversions</li>
                <li>Creating internal business tools</li>
              </ul>
            </div>
          </aside>
        </div>
      </Section>
      <Section tone="dark">
        <SectionHeader eyebrow="Related Tools" title="Keep going with the next useful task." copy="Internal links help visitors solve more problems and help search engines understand the platform." />
        <ToolGrid tools={related} navigate={navigate} />
      </Section>
      {guides.length > 0 && (
        <Section>
          <SectionHeader eyebrow="Guides" title="Read more before you use the result." copy="Practical guides that go deeper on the decisions this tool is built to support." />
          <div className="resource-grid">
            {guides.map((guide) => (
              <a className="resource-card" href={guide.path} onClick={(event) => handleLink(event, guide.path, navigate)} key={guide.path}>
                <span>Guide</span>
                <h3>{guide.title}</h3>
                <p>{guide.description}</p>
              </a>
            ))}
          </div>
        </Section>
      )}
      <Section>
        <SectionHeader eyebrow="FAQ" title={`Questions about the ${item.name.toLowerCase()}.`} />
        <FAQList faqs={item.faqs} />
      </Section>
      <LeadCTA />
    </>
  );
}

function Breadcrumbs({ items, navigate }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumbs">
      {items.map(([label, href], index) => (
        <span key={href}>
          {index < items.length - 1 ? <a href={href} onClick={(event) => handleLink(event, href, navigate)}>{label}</a> : label}
        </span>
      ))}
    </nav>
  );
}

function ToolWorkspace({ slug }) {
  const common = { panelClass: 'tool-panel' };
  const componentMap = {
    'website-cost-calculator': <WebsiteCostCalculator {...common} />,
    'website-roi-calculator': <WebsiteRoiCalculator {...common} />,
    'ai-prompt-generator': <PromptGenerator {...common} />,
    'meta-title-generator': <MetaTitleGenerator {...common} />,
    'meta-description-generator': <MetaDescriptionGenerator {...common} />,
    'schema-generator': <SchemaGenerator {...common} />,
    'open-graph-generator': <OpenGraphGenerator {...common} />,
    'robots-txt-generator': <RobotsGenerator {...common} />,
    'sitemap-generator': <SitemapGenerator {...common} />,
    'password-generator': <PasswordGenerator {...common} />,
    'uuid-generator': <UuidGenerator {...common} />,
    'json-formatter': <JsonFormatter {...common} mode="format" />,
    'json-validator': <JsonFormatter {...common} mode="validate" />,
    'base64-encoder': <Base64Tool {...common} mode="encode" />,
    'base64-decoder': <Base64Tool {...common} mode="decode" />,
    'regex-tester': <RegexTester {...common} />,
    'colour-palette-generator': <PaletteGenerator {...common} />,
    'gradient-generator': <GradientGenerator {...common} />,
    'css-generator': <CssGenerator {...common} />,
    'html-minifier': <Minifier {...common} type="html" />,
    'css-minifier': <Minifier {...common} type="css" />,
    'javascript-minifier': <Minifier {...common} type="js" />,
    'lorem-ipsum-generator': <LoremGenerator {...common} />,
    'qr-code-generator': <QrGenerator {...common} />,
    'invoice-generator': <InvoiceGenerator {...common} />,
    'freelance-quote-generator': <QuoteGenerator {...common} />,
    'project-cost-calculator': <ProjectCostCalculator {...common} />,
  };
  return componentMap[slug] || null;
}

function UtilityPanel({ children }) {
  return <div className="tool-panel">{children}</div>;
}

function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function ResultBox({ title, children }) {
  return <div className="result-box"><h3>{title}</h3>{children}</div>;
}

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="copy-button" type="button" onClick={() => {
      navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    }}>{copied ? 'Copied' : 'Copy'}</button>
  );
}

function WebsiteCostCalculator() {
  const [pages, setPages] = useState(4);
  const [complexity, setComplexity] = useState(1);
  const [features, setFeatures] = useState(['cms']);
  const [content, setContent] = useState(true);
  const [seo, setSeo] = useState(true);
  const base = 275 + pages * 30;
  const featureCost = features.reduce((sum, feature) => sum + ({ cms: 250, booking: 300, ecommerce: 850, membership: 750, automation: 650 }[feature] || 0), 0);
  const total = Math.max(399, Math.round((base + featureCost + (content ? 300 : 0) + (seo ? 350 : 0)) * complexity));
  return (
    <div className="tool-panel">
      <div className="form-grid">
        <Field label="Number of pages"><input type="number" min="1" value={pages} onChange={(e) => setPages(Number(e.target.value))} /></Field>
        <Field label="Complexity"><select value={complexity} onChange={(e) => setComplexity(Number(e.target.value))}><option value="1">Simple</option><option value="1.2">Professional</option><option value="1.55">Advanced</option></select></Field>
      </div>
      <CheckGroup label="Features" options={[['cms', 'CMS'], ['booking', 'Booking'], ['ecommerce', 'Ecommerce'], ['membership', 'Membership'], ['automation', 'Automation']]} values={features} setValues={setFeatures} />
      <div className="switch-row"><Toggle checked={content} setChecked={setContent} label="Copywriting/content support" /><Toggle checked={seo} setChecked={setSeo} label="Technical SEO setup" /></div>
      <ResultBox title="Estimated website budget"><p className="big-result">£{money(total)} - £{money(Math.round(total * 1.25))}</p><p>Websites can start from £249 for a focused professional build. Bigger scopes need a fixed plan around pages, integrations, launch date, and support.</p></ResultBox>
    </div>
  );
}

function WebsiteRoiCalculator() {
  const [visitors, setVisitors] = useState(1200);
  const [conversion, setConversion] = useState(3);
  const [leadValue, setLeadValue] = useState(600);
  const [closeRate, setCloseRate] = useState(25);
  const [cost, setCost] = useState(4500);
  const monthlyLeads = visitors * conversion / 100;
  const monthlyRevenue = monthlyLeads * closeRate / 100 * leadValue;
  const annualRevenue = monthlyRevenue * 12;
  const roi = ((annualRevenue - cost) / cost) * 100;
  const payback = monthlyRevenue > 0 ? cost / monthlyRevenue : 0;
  return (
    <div className="tool-panel">
      <div className="form-grid">
        <Field label="Monthly visitors"><input type="number" value={visitors} onChange={(e) => setVisitors(Number(e.target.value))} /></Field>
        <Field label="Website conversion %"><input type="number" value={conversion} onChange={(e) => setConversion(Number(e.target.value))} /></Field>
        <Field label="Average customer value (£)"><input type="number" value={leadValue} onChange={(e) => setLeadValue(Number(e.target.value))} /></Field>
        <Field label="Lead close rate %"><input type="number" value={closeRate} onChange={(e) => setCloseRate(Number(e.target.value))} /></Field>
        <Field label="Project cost (£)"><input type="number" value={cost} onChange={(e) => setCost(Number(e.target.value))} /></Field>
      </div>
      <ResultBox title="Projected return"><p className="big-result">£{money(annualRevenue)} annual revenue</p><p>{Math.round(monthlyLeads)} leads per month, £{money(monthlyRevenue)} monthly revenue, {Math.round(roi)}% first-year ROI, and payback in {payback.toFixed(1)} months.</p></ResultBox>
    </div>
  );
}

function PromptGenerator() {
  const [role, setRole] = useState('senior full-stack developer');
  const [task, setTask] = useState('audit my website and suggest conversion improvements');
  const [audience, setAudience] = useState('UK small business owners');
  const [format, setFormat] = useState('prioritised action plan');
  const output = `Act as a ${role}.\n\nTask: ${task}.\nAudience/context: ${audience}.\n\nRequirements:\n- Ask clarifying questions only if essential.\n- Be practical, specific, and commercially aware.\n- Prioritise high-impact recommendations first.\n- Include risks, trade-offs, and next steps.\n\nReturn the answer as a ${format}.`;
  return <GeneratorPanel fields={[['Role', role, setRole], ['Task', task, setTask], ['Audience or context', audience, setAudience], ['Output format', format, setFormat]]} title="Generated prompt" output={output} />;
}

function MetaTitleGenerator() {
  const [keyword, setKeyword] = useState('web developer UK');
  const [brand, setBrand] = useState('Dean Da Dev');
  const [intent, setIntent] = useState('Hire an expert');
  const titles = [
    `${keyword} | ${brand}`,
    `${keyword}: ${intent} | ${brand}`,
    `Professional ${keyword} for Growing Businesses`,
    `${brand} - ${keyword} and Software Services`,
    `Need a ${keyword}? Build It Properly with ${brand}`,
  ];
  return <GeneratorPanel fields={[['Primary keyword', keyword, setKeyword], ['Brand', brand, setBrand], ['Search intent', intent, setIntent]]} title="Title ideas" output={titles.join('\n')} />;
}

function MetaDescriptionGenerator() {
  const [page, setPage] = useState('web development services');
  const [benefit, setBenefit] = useState('fast, premium websites that generate leads');
  const [cta, setCta] = useState('Book a free discovery call');
  const output = `Get ${benefit} with Dean Da Dev's ${page}. Clear scope, modern UX, technical SEO, and production-ready delivery. ${cta}.`;
  return <GeneratorPanel fields={[['Page topic', page, setPage], ['Main benefit', benefit, setBenefit], ['CTA', cta, setCta]]} title="Meta description" output={output.slice(0, 160)} />;
}

function SchemaGenerator() {
  const [type, setType] = useState('LocalBusiness');
  const [name, setName] = useState('Dean Da Dev');
  const [url, setUrl] = useState(SITE_URL);
  const [description, setDescription] = useState('UK app development, web development, AI tool, and automation services.');
  const schema = {
    '@context': 'https://schema.org',
    '@type': type,
    name,
    url,
    description,
    ...(type === 'FAQPage' ? { mainEntity: [{ '@type': 'Question', name: 'Can you build this professionally?', acceptedAnswer: { '@type': 'Answer', text: 'Yes, Dean Da Dev can design, build, and deploy production-ready tools and websites.' } }] } : {}),
  };
  return <GeneratorPanel select={[type, setType, ['LocalBusiness', 'FAQPage', 'WebSite', 'Article', 'Service', 'Product']]} fields={[['Name', name, setName], ['URL', url, setUrl], ['Description', description, setDescription]]} title="JSON-LD" output={JSON.stringify(schema, null, 2)} />;
}

function OpenGraphGenerator() {
  const [title, setTitle] = useState('Dean Da Dev - Free Developer Tools');
  const [description, setDescription] = useState('Free AI, SEO, developer, and business tools for better websites and software projects.');
  const [url, setUrl] = useState(SITE_URL);
  const [image, setImage] = useState(`${SITE_URL}/images/bookrightly.jpg`);
  const output = `<meta property="og:type" content="website">\n<meta property="og:title" content="${escapeHtml(title)}">\n<meta property="og:description" content="${escapeHtml(description)}">\n<meta property="og:url" content="${url}">\n<meta property="og:image" content="${image}">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${escapeHtml(title)}">\n<meta name="twitter:description" content="${escapeHtml(description)}">\n<meta name="twitter:image" content="${image}">`;
  return <GeneratorPanel fields={[['Title', title, setTitle], ['Description', description, setDescription], ['URL', url, setUrl], ['Image URL', image, setImage]]} title="Social metadata" output={output} />;
}

function RobotsGenerator() {
  const [domain, setDomain] = useState(SITE_URL);
  const [allowAll, setAllowAll] = useState(true);
  const [disallow, setDisallow] = useState('/admin\n/private');
  const output = `User-agent: *\n${allowAll ? 'Allow: /' : disallow.split('\n').filter(Boolean).map((line) => `Disallow: ${line}`).join('\n')}\n\nSitemap: ${domain.replace(/\/$/, '')}/sitemap.xml`;
  return <div className="tool-panel"><Field label="Site URL"><input value={domain} onChange={(e) => setDomain(e.target.value)} /></Field><Toggle checked={allowAll} setChecked={setAllowAll} label="Allow all public pages" />{!allowAll && <Field label="Disallow paths"><textarea value={disallow} onChange={(e) => setDisallow(e.target.value)} /></Field>}<ResultBox title="robots.txt"><pre>{output}</pre><CopyButton value={output} /></ResultBox></div>;
}

function SitemapGenerator() {
  const [urls, setUrls] = useState(`${SITE_URL}/\n${SITE_URL}/free-tools\n${SITE_URL}/services`);
  const [freq, setFreq] = useState('weekly');
  const [priority, setPriority] = useState('0.8');
  const output = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.split('\n').filter(Boolean).map((url) => `  <url>\n    <loc>${escapeHtml(url.trim())}</loc>\n    <changefreq>${freq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`).join('\n')}\n</urlset>`;
  return <GeneratorPanel select={[freq, setFreq, ['daily', 'weekly', 'monthly', 'yearly']]} fields={[['URLs, one per line', urls, setUrls, 'textarea'], ['Priority', priority, setPriority]]} title="XML sitemap" output={output} />;
}

function PasswordGenerator() {
  const [length, setLength] = useState(18);
  const [symbols, setSymbols] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [password, setPassword] = useState(() => makePassword(18, true, true));
  return <div className="tool-panel"><div className="form-grid"><Field label="Length"><input type="number" min="8" max="64" value={length} onChange={(e) => setLength(Number(e.target.value))} /></Field></div><div className="switch-row"><Toggle checked={symbols} setChecked={setSymbols} label="Symbols" /><Toggle checked={numbers} setChecked={setNumbers} label="Numbers" /></div><button className="button button-primary" type="button" onClick={() => setPassword(makePassword(length, symbols, numbers))}>Generate password</button><ResultBox title="Password"><p className="mono-result">{password}</p><CopyButton value={password} /></ResultBox></div>;
}

function UuidGenerator() {
  const [count, setCount] = useState(5);
  const values = useMemo(() => Array.from({ length: count }, () => crypto.randomUUID()).join('\n'), [count]);
  const [output, setOutput] = useState(values);
  return <div className="tool-panel"><Field label="How many UUIDs?"><input type="number" min="1" max="100" value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field><button className="button button-primary" type="button" onClick={() => setOutput(Array.from({ length: count }, () => crypto.randomUUID()).join('\n'))}>Generate UUIDs</button><ResultBox title="UUIDs"><pre>{output}</pre><CopyButton value={output} /></ResultBox></div>;
}

function JsonFormatter({ mode }) {
  const [input, setInput] = useState('{"name":"Dean Da Dev","tools":["SEO","AI","Developer"]}');
  let output;
  let valid = true;
  try { output = mode === 'format' ? JSON.stringify(JSON.parse(input), null, 2) : 'Valid JSON'; } catch (error) { valid = false; output = error.message; }
  return <div className="tool-panel"><Field label="JSON input"><textarea value={input} onChange={(e) => setInput(e.target.value)} /></Field><ResultBox title={valid ? (mode === 'format' ? 'Formatted JSON' : 'Validation result') : 'JSON error'}><pre>{output}</pre>{valid && <CopyButton value={output} />}</ResultBox></div>;
}

function Base64Tool({ mode }) {
  const [input, setInput] = useState(mode === 'encode' ? 'Dean Da Dev' : 'RGVhbiBEYSBEZXY=');
  let output;
  try { output = mode === 'encode' ? btoa(unescape(encodeURIComponent(input))) : decodeURIComponent(escape(atob(input))); } catch { output = 'Invalid Base64 input'; }
  return <GeneratorPanel fields={[[mode === 'encode' ? 'Text to encode' : 'Base64 to decode', input, setInput, 'textarea']]} title={mode === 'encode' ? 'Base64 output' : 'Decoded text'} output={output} />;
}

function RegexTester() {
  const [pattern, setPattern] = useState('\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b');
  const [flags, setFlags] = useState('gi');
  const [text, setText] = useState('Email dean@example.com or hello@dean-da-dev.co.uk for a quote.');
  let matches = [];
  let error = '';
  try { matches = [...text.matchAll(new RegExp(pattern, flags))].map((match) => match[0]); } catch (err) { error = err.message; }
  return <div className="tool-panel"><div className="form-grid"><Field label="Pattern"><input value={pattern} onChange={(e) => setPattern(e.target.value)} /></Field><Field label="Flags"><input value={flags} onChange={(e) => setFlags(e.target.value)} /></Field></div><Field label="Sample text"><textarea value={text} onChange={(e) => setText(e.target.value)} /></Field><ResultBox title="Matches">{error ? <p>{error}</p> : <><p>{matches.length} matches found.</p><pre>{matches.join('\n') || 'No matches yet.'}</pre></>} </ResultBox></div>;
}

function PaletteGenerator() {
  const [base, setBase] = useState('#38bdf8');
  const palette = makePalette(base);
  return <div className="tool-panel"><Field label="Base colour"><input type="color" value={base} onChange={(e) => setBase(e.target.value)} /></Field><div className="swatch-grid">{palette.map((color) => <div className="swatch" key={color} style={{ background: color }}><span>{color}</span></div>)}</div><ResultBox title="CSS variables"><pre>{palette.map((color, i) => `--brand-${(i + 1) * 100}: ${color};`).join('\n')}</pre><CopyButton value={palette.map((color, i) => `--brand-${(i + 1) * 100}: ${color};`).join('\n')} /></ResultBox></div>;
}

function GradientGenerator() {
  const [from, setFrom] = useState('#2563eb');
  const [to, setTo] = useState('#06b6d4');
  const [angle, setAngle] = useState(135);
  const css = `background: linear-gradient(${angle}deg, ${from}, ${to});`;
  return <div className="tool-panel"><div className="form-grid"><Field label="From"><input type="color" value={from} onChange={(e) => setFrom(e.target.value)} /></Field><Field label="To"><input type="color" value={to} onChange={(e) => setTo(e.target.value)} /></Field><Field label="Angle"><input type="number" value={angle} onChange={(e) => setAngle(Number(e.target.value))} /></Field></div><div className="gradient-preview" style={{ background: `linear-gradient(${angle}deg, ${from}, ${to})` }} /><ResultBox title="CSS"><pre>{css}</pre><CopyButton value={css} /></ResultBox></div>;
}

function CssGenerator() {
  const [type, setType] = useState('button');
  const snippets = {
    button: `.button {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-height: 44px;\n  padding: 0 18px;\n  border-radius: 12px;\n  background: linear-gradient(135deg, #2563eb, #06b6d4);\n  color: #ffffff;\n  font-weight: 700;\n}`,
    card: `.card {\n  border: 1px solid rgba(255,255,255,.1);\n  border-radius: 8px;\n  background: #101827;\n  box-shadow: 0 24px 80px rgba(0,0,0,.24);\n  padding: 24px;\n}`,
    section: `.section {\n  width: 100%;\n  padding: clamp(64px, 10vw, 120px) clamp(20px, 5vw, 56px);\n}\n.section-inner {\n  max-width: 1160px;\n  margin: 0 auto;\n}`,
  };
  return <div className="tool-panel"><Field label="Component"><select value={type} onChange={(e) => setType(e.target.value)}><option value="button">Button</option><option value="card">Card</option><option value="section">Section</option></select></Field><ResultBox title="Generated CSS"><pre>{snippets[type]}</pre><CopyButton value={snippets[type]} /></ResultBox></div>;
}

function Minifier({ type }) {
  const samples = {
    html: '<section>\n  <!-- comment -->\n  <h1>Dean Da Dev</h1>\n  <p>Free tools</p>\n</section>',
    css: '.card {\n  color: white;\n  padding: 24px;\n}\n/* comment */',
    js: 'function hello(name) {\n  // comment\n  return `Hello ${name}`;\n}',
  };
  const [input, setInput] = useState(samples[type]);
  const output = minify(input, type);
  return <GeneratorPanel fields={[[`${type.toUpperCase()} input`, input, setInput, 'textarea']]} title="Minified output" output={output} />;
}

function LoremGenerator() {
  const [count, setCount] = useState(3);
  const [unit, setUnit] = useState('paragraphs');
  const output = makeLorem(count, unit);
  return <div className="tool-panel"><div className="form-grid"><Field label="Amount"><input type="number" min="1" max="20" value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field><Field label="Unit"><select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="paragraphs">Paragraphs</option><option value="sentences">Sentences</option><option value="words">Words</option></select></Field></div><ResultBox title="Generated copy"><pre>{output}</pre><CopyButton value={output} /></ResultBox></div>;
}

function QrGenerator() {
  const [value, setValue] = useState(SITE_URL);
  const [dataUrl, setDataUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(value || ' ', { width: 320, margin: 2, color: { dark: '#020617', light: '#ffffff' } })).then((url) => { if (!cancelled) setDataUrl(url); });
    return () => { cancelled = true; };
  }, [value]);
  return <div className="tool-panel"><Field label="QR code content"><input value={value} onChange={(e) => setValue(e.target.value)} /></Field>{dataUrl && <div className="qr-wrap"><img src={dataUrl} alt="Generated QR code" /><a className="button button-primary" href={dataUrl} download="dean-da-dev-qr.png">Download PNG</a></div>}</div>;
}

function InvoiceGenerator() {
  const [client, setClient] = useState('Client Ltd');
  const [rate, setRate] = useState(650);
  const [days, setDays] = useState(5);
  const [vat, setVat] = useState(20);
  const subtotal = rate * days;
  const tax = subtotal * vat / 100;
  const total = subtotal + tax;
  const output = `Invoice\nClient: ${client}\nService: Web development and delivery\nQuantity: ${days} days\nRate: £${money(rate)}\nSubtotal: £${money(subtotal)}\nVAT (${vat}%): £${money(tax)}\nTotal due: £${money(total)}\nPayment terms: 7 days`;
  return <GeneratorPanel fields={[['Client', client, setClient], ['Day rate (£)', rate, setRate, 'number'], ['Days', days, setDays, 'number'], ['VAT %', vat, setVat, 'number']]} title="Invoice summary" output={output} />;
}

function QuoteGenerator() {
  const [project, setProject] = useState('Business website rebuild');
  const [scope, setScope] = useState('Discovery, UX design, responsive build, CMS setup, technical SEO, launch support');
  const [price, setPrice] = useState(4800);
  const [timeline, setTimeline] = useState('4-6 weeks');
  const output = `Project quote: ${project}\n\nScope:\n${scope.split(',').map((item) => `- ${item.trim()}`).join('\n')}\n\nTimeline: ${timeline}\nInvestment: £${money(Number(price))}\n\nNext step: confirm scope, milestones, payment schedule, and launch date.`;
  return <GeneratorPanel fields={[['Project', project, setProject], ['Scope items, comma separated', scope, setScope, 'textarea'], ['Price (£)', price, setPrice, 'number'], ['Timeline', timeline, setTimeline]]} title="Freelance quote" output={output} />;
}

function ProjectCostCalculator() {
  const [weeks, setWeeks] = useState(6);
  const [people, setPeople] = useState(1);
  const [rate, setRate] = useState(650);
  const [risk, setRisk] = useState(15);
  const [integrations, setIntegrations] = useState(2);
  const subtotal = weeks * 5 * people * rate + integrations * 750;
  const total = subtotal * (1 + risk / 100);
  return <div className="tool-panel"><div className="form-grid"><Field label="Weeks"><input type="number" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} /></Field><Field label="Team size"><input type="number" value={people} onChange={(e) => setPeople(Number(e.target.value))} /></Field><Field label="Day rate (£)"><input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} /></Field><Field label="Integrations"><input type="number" value={integrations} onChange={(e) => setIntegrations(Number(e.target.value))} /></Field><Field label="Risk buffer %"><input type="number" value={risk} onChange={(e) => setRisk(Number(e.target.value))} /></Field></div><ResultBox title="Estimated project budget"><p className="big-result">£{money(total)}</p><p>Includes delivery time, integrations, and a {risk}% buffer for unknowns. Use this as a planning range, then scope properly before committing.</p></ResultBox></div>;
}

function GeneratorPanel({ fields, title, output, select }) {
  return (
    <div className="tool-panel">
      {select && <Field label="Schema type"><select value={select[0]} onChange={(e) => select[1](e.target.value)}>{select[2].map((value) => <option key={value} value={value}>{value}</option>)}</select></Field>}
      <div className="form-grid">
        {fields.map(([label, value, setter, kind = 'text']) => (
          <Field label={label} key={label}>
            {kind === 'textarea' ? <textarea value={value} onChange={(e) => setter(e.target.value)} /> : <input type={kind} value={value} onChange={(e) => setter(kind === 'number' ? Number(e.target.value) : e.target.value)} />}
          </Field>
        ))}
      </div>
      <ResultBox title={title}><pre>{output}</pre><CopyButton value={output} /></ResultBox>
    </div>
  );
}

function CheckGroup({ label, options, values, setValues }) {
  return (
    <div className="check-group">
      <span>{label}</span>
      <div>
        {options.map(([value, text]) => <Toggle key={value} checked={values.includes(value)} label={text} setChecked={(checked) => setValues(checked ? [...values, value] : values.filter((item) => item !== value))} />)}
      </div>
    </div>
  );
}

function Toggle({ checked, setChecked, label }) {
  return <label className="toggle"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>{label}</span></label>;
}

function FAQList({ faqs }) {
  return <div className="faq-list">{faqs.map((faq) => <details key={faq.q}><summary>{faq.q}</summary><p>{faq.a}</p></details>)}</div>;
}

function ServicesSnapshot() {
  const services = [
    ['Apps', 'App Development', 'Mobile apps and progressive web apps for customer portals, booking flows, marketplaces, AI products, and MVP launches.', siteImages.appPhone],
    ['Websites', 'Web Development', 'Premium websites, landing pages, SEO foundations, booking flows, ecommerce, and CMS builds.', siteImages.websiteDesignScreen],
    ['Operations', 'Business Tools', 'Practical dashboards, calculators, client intake forms, admin views, and workflow helpers for smaller business operations.', siteImages.businessTools],
    ['AI', 'AI Development', 'Prompt systems, AI assistants, automations, document workflows, and lead-generation tools.', siteImages.codeDesk],
  ];

  return (
    <Section>
      <SectionHeader eyebrow="Services" title="When a free tool is not enough, hire the builder." copy="Dean Da Dev designs and ships the production version: mobile apps, fast websites, dashboards, AI workflows, automation, and useful business tools." />
      <div className="service-grid">
        {services.map(([label, title, copy, image]) => (
          <div className="service-card" key={title}>
            <img src={image.src} alt={image.alt} loading="lazy" />
            <span>{label}</span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

function ServicesDetail() {
  const details = [
    ['Website Builds', 'Structure, copy direction, responsive design, enquiry forms, reviews, technical SEO basics, analytics, and launch support.'],
    ['App MVPs', 'User flows, core screens, authentication, simple backend/database, testing, deployment guidance, and a sensible roadmap for version two.'],
    ['AI Tools', 'Prompt systems, intake flows, content helpers, workflow assistants, document processing ideas, and polished interfaces around AI outputs.'],
    ['Dashboards & Automations', 'Admin views, calculators, lead tools, simple reporting, form-to-email workflows, and operations helpers for repetitive tasks.'],
    ['Launch Support', 'Domain setup, deployment, basic tracking, feedback fixes, performance checks, and a clear handover so you are not left guessing.'],
    ['Growth Improvements', 'Conversion sections, SEO metadata, internal links, FAQs, CTAs, and follow-up improvements based on what visitors actually do.'],
  ];

  return (
    <Section tone="dark" className="services-detail-section">
      <div id="services-detail" className="anchor-target" />
      <SectionHeader eyebrow="More Detail" title="What you actually get when we build." copy="The first service cards are the categories. This section explains the practical work behind them." />
      <div className="detail-grid">
        {details.map(([title, copy]) => (
          <div className="detail-card" key={title}>
            <h3>{title}</h3>
            <p>{copy}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

const REVIEWS = [
  {
    name: 'Jane Ford',
    initials: 'JF',
    color: '#7c3aed',
    service: 'Booking App',
    text: "I recently worked with Dean to build a booking and scheduling app, and I honestly couldn't be happier with the experience. Communication was smooth and consistent — he kept me in the loop at every stage. What really impressed me was how quickly everything came together without any drop in quality. Dean clearly knew what he was doing, but more than that, he genuinely cared about getting it right for me. There were moments where Dean went above and beyond what I expected — suggesting improvements I hadn't even thought of. I'll definitely be working with him again.",
  },
  {
    name: 'Sean Bree',
    initials: 'SB',
    color: '#0369a1',
    service: 'App Rebuild',
    text: "I highly recommend Dean for any mobile app development or app troubleshooting needs. I hired him to fix and rebuild my application, and the results have been incredible. Dean demonstrated deep technical expertise in full-stack app development, quickly identifying the root causes of my app's performance issues and implementing a robust, scalable rebuild. He was professional, transparent about timelines, and maintained excellent communication throughout. His work has significantly improved my app's functionality and user experience.",
  },
  {
    name: 'Blossom Burt',
    initials: 'BB',
    color: '#059669',
    service: 'E-Commerce Website',
    text: "Working with Dean to create bellaflorjewellery was a fantastic experience. I had a specific vision for how I wanted my jewellery pieces to be displayed, and Dean brought that vision to life perfectly. Dean was incredibly patient with my requests and provided great technical advice throughout the process to ensure the site was fast and easy for my customers to navigate. I'm thrilled with the end result — the site looks beautiful and is already helping me grow my business. I couldn't have asked for a better partner for this project!",
  },
];

function SocialProofBanner() {
  const [activeReview, setActiveReview] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActiveReview((index) => (index + 1) % REVIEWS.length);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [activeReview]);

  const moveReview = (direction) => {
    setActiveReview((index) => (index + direction + REVIEWS.length) % REVIEWS.length);
  };

  return (
    <section className="reviews-section" aria-label="Client reviews">
      <div className="section-inner">
        <div className="reviews-header">
          <div className="reviews-rating">
            <span className="sp-stars" aria-label="5 stars">★★★★★</span>
            <div>
              <strong>5.0 out of 5</strong>
              <p>7 verified Google Reviews</p>
            </div>
          </div>
          <a className="button button-secondary" href={BOOKING_URL}>Book a free discovery call →</a>
        </div>
        <div className="reviews-viewport">
          <div className="reviews-grid" style={{ '--review-index': activeReview }}>
            {REVIEWS.map((r) => (
            <div className="review-card" key={r.name}>
              <div className="review-stars" aria-label="5 stars">★★★★★</div>
              <p className="review-text">"{r.text}"</p>
              <div className="review-author">
                <div className="review-avatar" style={{ background: r.color }} aria-hidden="true">{r.initials}</div>
                <div>
                  <strong>{r.name}</strong>
                  <span>{r.service}</span>
                </div>
              </div>
            </div>
          ))}
          </div>
        </div>
        <div className="review-controls" aria-label="Review carousel controls">
          <button type="button" onClick={() => moveReview(-1)} aria-label="Previous review">‹</button>
          <div className="review-dots" aria-hidden="true">
            {REVIEWS.map((r, index) => <span className={activeReview === index ? 'active' : ''} key={r.name} />)}
          </div>
          <button type="button" onClick={() => moveReview(1)} aria-label="Next review">›</button>
        </div>
      </div>
    </section>
  );
}

function LeadCTA() {
  const openContactModal = useContactModal();
  return (
    <section className="lead-cta">
      <div>
        <p className="eyebrow">Need this built professionally?</p>
        <h2>Hire Dean Da Dev to turn the idea into a real product.</h2>
        <p>Tell me what you want to build and get an honest view of the likely scope, price and next step.</p>
      </div>
      <div className="button-row">
        <button type="button" className="button button-primary" onClick={openContactModal}>Get an honest scope estimate</button>
        <a className="button button-secondary" href={BOOKING_URL}>Book a call</a>
      </div>
    </section>
  );
}

function AboutPage({ navigate }) {
  return (
    <>
      <Hero
        eyebrow="About Dean Da Dev"
        title="UK developer who builds and ships real products, not mockups."
        copy="9 live apps shipped. Full-stack from design to deployment — without agency overhead."
        primary={['Book a discovery call', BOOKING_URL]}
        secondary={['See live work', '/portfolio']}
        navigate={navigate}
      />
      <Section>
        <div className="about-layout">
          <div className="about-photo">
            <img src="/images/dean.webp" alt="Dean Burt, founder of Dean Da Dev, UK full-stack developer" />
          </div>
          <div className="about-bio">
            <p className="eyebrow">Dean Burt · Founder</p>
            <h2>Building production-grade apps and websites for UK businesses.</h2>
            <p>Dean Burt is a UK-based full-stack developer who designs, builds, and ships mobile apps, websites, AI tools, and dashboards for local businesses and early-stage founders. Every project is handled end to end — from initial scope and UX through development, App Store submission, and deployment.</p>
            <p>With 9 live production apps and a track record of shipping properly scoped projects in weeks, Dean Da Dev offers professional development without traditional agency overhead. No account managers or handoffs — just a direct line to the developer building your product.</p>
            <div className="about-stats">
              {[['9', 'Live apps shipped'], ['4–8 wk', 'Average time to launch'], ['100%', 'Handled end to end'], ['UK', 'Based and built here']].map(([n, l]) => (
                <div key={l} className="about-stat">
                  <strong>{n}</strong>
                  <span>{l}</span>
                </div>
              ))}
            </div>
            <div className="button-row">
              <Button href={BOOKING_URL} navigate={navigate}>Book a free discovery call</Button>
              <Button href="/portfolio" variant="secondary" navigate={navigate}>See live work</Button>
            </div>
          </div>
        </div>
      </Section>
      <SocialProofBanner />
      <ServicesSnapshot />
    </>
  );
}

const SERVICES_FAQS = [
  { q: 'What services does Dean Da Dev offer?', a: 'Website design and development, custom web apps, AI-powered tools, dashboards, and business process automation — all built and delivered by one developer, from planning through to launch.' },
  { q: 'Do you build both websites and apps?', a: 'Yes. Websites start from £249 for small businesses that need a professional online presence, and web apps start from £699 for booking systems, dashboards, customer portals, and other custom software.' },
  { q: 'Can you add AI features to an existing website or app?', a: "Yes. Common additions include AI chat assistants trained on a business's own content, automated report or content generation, and workflow automation that removes manual admin work." },
  { q: 'Do you offer ongoing support after launch?', a: 'Yes. Every website and app includes 12 months of support and minor updates from launch. It covers bug fixes, small content and layout changes, security updates and technical help.' },
];

function ServicesPage({ navigate }) {
  return <><Hero eyebrow="Services" title="App development, web development, AI tools, and automation for UK businesses." copy="From a conversion-focused website to a mobile app, dashboard, or AI workflow, Dean Da Dev handles planning, UX, development, launch, and iteration." primary={['See what you get', '#services-detail']} secondary={['View pricing', '/pricing']} navigate={navigate} /><ServiceDirectory navigate={navigate} /><ImageFeatureSection /><ServicesDetail /><Section><SectionHeader eyebrow="FAQ" title="Common questions about these services." /><FAQList faqs={SERVICES_FAQS} /></Section><LeadCTA /></>;
}

function ServiceDirectory({ navigate, exclude }) {
  return (
    <Section>
      <SectionHeader eyebrow="Development Services" title="Choose the right build for your business." copy="Explore the scope, starting prices and examples for the work you need." />
      <div className="resource-grid">
        {servicePages.filter((service) => service.path !== exclude).map((service) => (
          <a className="resource-card" key={service.path} href={service.path} onClick={(event) => handleLink(event, service.path, navigate)}>
            <span>{service.price}</span>
            <h3>{service.label}</h3>
            <p>{service.intro}</p>
          </a>
        ))}
      </div>
    </Section>
  );
}

function ProjectProofSection({ project, navigate }) {
  return (
    <Section tone="dark">
      <div className={project.image ? 'project-proof project-proof-with-image' : 'project-proof'}>
        <div>
          <SectionHeader eyebrow={project.type} title={project.name} copy={project.copy} />
          <div className="button-row">
            <Button href={project.url} variant="secondary">View the live project</Button>
            <Button href="/portfolio" variant="secondary" navigate={navigate}>Explore Dean’s portfolio</Button>
          </div>
        </div>
        {project.image && (
          <a className="project-proof-image" href={project.url}>
            <img src={project.image} alt={project.imageAlt} width="1000" height="539" loading="lazy" decoding="async" />
          </a>
        )}
      </div>
    </Section>
  );
}

function ServiceLandingPage({ route, navigate }) {
  const service = route.service;
  const openContactModal = useContactModal();
  return (
    <>
      <Hero eyebrow={service.label} title={service.heading} copy={service.intro} primary={['Discuss your project', '#project-enquiry']} primaryAction={openContactModal} secondary={['Compare prices', '/pricing']} compact navigate={navigate} />
      <Section>
        <SectionHeader eyebrow="Scope & Budget" title={service.price} copy={service.scope} />
        <div className="value-grid">
          {service.sections.map(([heading, copy]) => <article className="value-card" key={heading}><h2>{heading}</h2><p>{copy}</p></article>)}
        </div>
      </Section>
      <ProjectProofSection project={service.project} navigate={navigate} />
      <Section>
        <article className="guide-article">
          <h2>Work directly with a UK freelance developer</h2>
          <p>Dean Burt is based in {BUSINESS_LOCATION}, working with businesses across the UK. Start with a free discovery conversation about your requirements, budget and timeline. The deliverables, final price and release plan are agreed before work begins.</p>
          <p><a href="/about" onClick={(event) => handleLink(event, '/about', navigate)}>Meet Dean</a>, <a href="/pricing" onClick={(event) => handleLink(event, '/pricing', navigate)}>compare development packages</a> or <a href={BOOKING_URL} onClick={(event) => handleLink(event, BOOKING_URL, navigate)}>book a discovery call</a>.</p>
        </article>
      </Section>
      <Section tone="dark"><SectionHeader eyebrow="FAQ" title={`Questions about ${service.label.toLowerCase()}.`} /><FAQList faqs={service.faqs} /></Section>
      <ServiceDirectory navigate={navigate} exclude={service.path} />
      <LeadCTA />
    </>
  );
}

const MY_PRODUCTS = [
  {
    name: 'Nerd Multiverse',
    tag: 'Collector Marketplace',
    url: 'https://nerd-multiverse.deanburt1308.workers.dev',
    img: '/images/nerd-multiverse.jpg',
    desc: 'A cinematic second-hand marketplace for nerd, geek, and collector goods. The platform combines real-time listings, seller and admin dashboards, favourites, orders, reviews, and compressed product-photo uploads in one responsive PWA.',
    tags: ['React', 'TypeScript', 'Firebase', 'Marketplace', 'Cloudflare Workers'],
    categories: ['Latest', 'Marketplaces'],
  },
  {
    name: 'Quick Scan First',
    tag: 'Developer Security Tool',
    url: 'https://www.dean-da-dev.co.uk/quick-scan-first/',
    img: '/images/quick-scan-first.jpg',
    desc: 'A Chrome extension that scans GitHub repositories before launch, flags exposed secrets, unsafe database rules, missing authentication checks, dependency risks, and payment bugs, then prepares reviewed fixes as pull requests.',
    tags: ['Chrome Extension', 'React', 'TypeScript', 'Claude AI', 'GitHub API'],
    categories: ['Latest', 'Developer Tools'],
  },
  {
    name: 'First We Plan',
    tag: 'Mortgage Planner',
    url: 'https://mortgage.dean-da-dev.co.uk/',
    img: '/images/first-we-plan.jpg',
    desc: 'A free mortgage and household affordability planner — deposit, monthly payments, and total interest, plus a full essential vs optional expense breakdown and a PDF report, all calculated in the browser.',
    tags: ['React', 'Finance', 'Calculator', 'WordPress Plugin'],
    categories: ['Business Tools'],
  },
  {
    name: 'BackTheVibes',
    tag: 'Music Streaming',
    url: 'https://www.backthevibes.com/',
    img: '/images/backthevibes.jpg',
    desc: 'An independent music listening platform where discovery feels human, artists keep control of their work, and every subscription directly supports the artists behind it.',
    tags: ['React', 'Streaming', 'SaaS', 'Artist Payouts'],
    categories: ['Platforms'],
  },
  {
    name: 'Show2Build',
    tag: 'Developer Marketplace',
    url: 'https://www.show2build.uk/',
    img: '/images/show2build.jpg',
    desc: 'A proof-first developer marketplace where clients give three developers the same brief, compare real working builds after a 24-hour challenge, and hire with confidence.',
    tags: ['Marketplace', 'SaaS', 'Web App', 'Project Workflow'],
    categories: ['Marketplaces'],
  },
  {
    name: 'Bookrightly',
    tag: 'Booking SaaS',
    url: 'https://www.bookrightly.co.uk/',
    img: '/images/bookrightly.jpg',
    desc: 'A UK booking marketplace for barbers, hairdressers, decorators, and personal trainers. Each business gets a public profile, online booking, Stripe payments, and a full dashboard — all on one platform.',
    tags: ['React', 'Firebase', 'Stripe', 'PWA', 'Cloudflare Workers'],
    categories: ['Marketplaces', 'Platforms'],
  },
  {
    name: "DB's AI Trainer",
    tag: 'AI App',
    url: 'https://dbworkouts.co.uk/ai-plans',
    img: '/images/4.jpg',
    desc: 'A personal AI fitness trainer that generates custom workout plans, tracks progress, and adapts its recommendations to the user over time. Built for DB\'s Workouts.',
    tags: ['React', 'AI', 'Firebase'],
    categories: ['AI Products'],
  },
  {
    name: 'Growth Audit',
    tag: 'AI App',
    url: 'https://app.dean-da-dev.co.uk/',
    img: '/images/3.jpg',
    desc: 'A free, AI-powered website growth audit tool that scans a business website for SEO, speed, and trust issues and returns prioritised, actionable fixes in under 30 seconds.',
    tags: ['React', 'AI', 'SEO'],
    categories: ['AI Products'],
  },
  {
    name: 'AI Growth Platform',
    tag: 'AI App',
    url: 'https://ai-business-growth-platform.pages.dev/',
    img: '/images/7.jpg',
    desc: 'An AI-driven lead discovery platform that scans the web for businesses matching a target profile and helps sales teams find and reach prospective customers faster.',
    tags: ['React', 'AI', 'Cloudflare'],
    categories: ['AI Products'],
  },
];

const PORTFOLIO_APPS = [
  {
    name: 'Thor Computer',
    tag: 'Repair Marketplace',
    url: 'https://thorcomputers.dbsworkouts.workers.dev',
    img: '/images/thor-computer.jpg',
    desc: 'A computer repair marketplace with quotes, bookings and payments. Engineers manage jobs and messages, while an admin dashboard handles approvals, finance and leads.',
  },
  {
    name: 'Perennia',
    tag: 'Dating App',
    url: 'https://perennia-coral.vercel.app/',
    img: '/images/perennia.jpg',
    desc: 'A star-sign-based dating app that pairs a structured compatibility system with astrological insight to introduce users with genuine long-term potential.',
  },
  {
    name: 'Bella Flor Jewellery',
    tag: 'E-Commerce',
    url: 'https://www.bellaflorjewellery.co.uk/',
    img: '/images/5.jpg',
    desc: 'A full e-commerce store for a UK handmade jewellery brand — product catalogue, shopping cart, and a checkout experience built to convert.',
  },
  {
    name: 'Payment Card Services',
    tag: 'Website',
    url: 'https://www.paymentcardservices.co.uk/',
    img: '/images/6.jpg',
    desc: 'A professional lead-generation website for a UK payment card services business, built to establish credibility and drive enquiries.',
  },
];

const DEMO_SITES = [
  {
    name: 'Stillwater Mindfulness',
    category: 'Mindfulness & Wellness',
    tag: 'Mindfulness Website',
    industry: 'Mindfulness teachers · Meditation · Wellness',
    url: 'https://stillwater-mindfulness.deanburt1308.workers.dev/',
    img: '/images/stillwater-mindfulness.webp',
    desc: 'A mindfulness website demo with a video hero, session pricing and local search pages. Includes a client admin app for content, images, enquiries and push notifications.',
  },
  {
    name: 'Veyra Strength',
    category: 'Fitness & Sport',
    tag: 'Personal Training & Online Coaching',
    industry: 'Personal trainers · Fitness coaches · Wellness',
    url: 'https://dean1234533.github.io/veyra-strength-website/',
    sourceUrl: 'https://github.com/dean1234533/veyra-strength-website',
    img: '/images/veyra-strength.jpg',
    desc: 'A fictional fitness brand with video heroes, coaching and recovery pages, local search content and an enquiry preview.',
  },
  {
    name: 'Luma & Vale Cleaning',
    category: 'Cleaning',
    img: '/images/luma-vale.webp',
    tag: 'Cleaning Survey & Enquiry Flow',
    industry: 'Cleaning companies · Property services',
    url: 'https://dm-cleaning-survey.pages.dev/',
    desc: 'A fictional cleaning demo; enquiries are not sent. Its five-step survey covers property details, cleaning needs, dates and photo previews.',
  },
  {
    name: 'The Beauty Studio',
    category: 'Beauty',
    img: '/images/beauty-studio.webp',
    tag: 'Salon & Booking System',
    industry: 'Hair salons · Beauty · Barbers',
    url: 'https://dean1234533.github.io/The-Beauty-Studio-Premium-Booking-Website-Demo/',
    adminUrl: 'https://dean1234533.github.io/The-Beauty-Studio-Premium-Booking-Website-Demo/admin',
    desc: 'Premium salon website with an online booking system and admin panel. Show this to hair salon, beauty, and barber prospects.',
  },
  {
    name: 'Da Gym',
    category: 'Fitness & Sport',
    img: '/images/da-gym.webp',
    tag: 'Fitness Website',
    industry: 'Gyms · Personal trainers · Fitness centres',
    url: 'https://dean1234533.github.io/Da-Gym-Premium-Fitness-Website-Mockup/',
    desc: 'High-impact gym and fitness website with membership sections, class timetable, and trainer profiles. Built for outreach to fitness businesses.',
  },
  {
    name: 'The Law Firm',
    category: 'Legal',
    img: '/images/law-firm.webp',
    tag: 'Professional Services',
    industry: 'Law firms · Solicitors',
    url: 'https://dean1234533.github.io/Da-Law-Firm-Premium-Law-Firm-Website-Mockup/',
    desc: 'A calm, credible law firm website with practice area pages, team profiles, and a clear enquiry flow. Built to close legal sector prospects.',
  },
  {
    name: 'Apex Boxing Club',
    category: 'Fitness & Sport',
    img: '/images/apex-boxing.webp',
    tag: 'Sports & Fitness',
    industry: 'Boxing clubs · Martial arts · Sports clubs',
    url: 'https://dean1234533.github.io/Apex-boxing-club-Premium-Website-Mockup/',
    desc: 'Bold, energetic boxing club website with class schedules, coach bios, and a trial session CTA. Works for any combat sport or sports club.',
  },
];

function PortfolioPage({ navigate }) {
  const workFilters = ['My Products', 'Industry Demos', 'Client Work'];
  const [activeWorkFilter, setActiveWorkFilter] = useState('My Products');
  const showWork = (category) => activeWorkFilter === category;
  const productCategories = ['Latest', 'Marketplaces', 'Developer Tools', 'Business Tools', 'AI Products', 'Platforms'];
  const [activeProductCategory, setActiveProductCategory] = useState('Latest');
  const visibleProducts = MY_PRODUCTS.filter((product) => product.categories.includes(activeProductCategory));
  const demoCategories = ['Mindfulness & Wellness', 'Fitness & Sport', 'Cleaning', 'Beauty', 'Legal'];
  const [activeDemoCategory, setActiveDemoCategory] = useState('Mindfulness & Wellness');
  const visibleDemos = DEMO_SITES.filter((demo) => demo.category === activeDemoCategory);

  return (
    <>
      <Hero
        eyebrow="Portfolio"
        title="Live products, client work, and industry demos."
        copy="Products I own, websites and apps built for clients, and industry demo sites you can use to close deals in your target sectors."
        primary={['Book a discovery call', BOOKING_URL]}
        secondary={['View pricing', '/pricing']}
        navigate={navigate}
      />

      <div className="portfolio-filterbar">
        <div className="section-inner">
          <p className="eyebrow">Browse the portfolio</p>
          <div className="product-category-tabs portfolio-filters" role="group" aria-label="Filter portfolio projects">
            {workFilters.map((filter) => <button type="button" key={filter} aria-pressed={activeWorkFilter === filter} aria-controls="portfolio-results" className={activeWorkFilter === filter ? 'is-active' : ''} onClick={() => setActiveWorkFilter(filter)}>{filter}</button>)}
          </div>
          <p className="portfolio-filter-status" role="status">{`Showing ${activeWorkFilter.toLowerCase()}.`}</p>
        </div>
      </div>

      <div id="portfolio-results">
      {/* My Products */}
      {showWork('My Products') && <Section tone="dark">
        <SectionHeader eyebrow="My Products" title="Apps and platforms I built, own, and run." copy="Browse by category to see a focused selection instead of every product at once." />
        <div className="product-category-tabs" role="tablist" aria-label="Product categories">
          {productCategories.map((category) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeProductCategory === category}
              className={activeProductCategory === category ? 'is-active' : ''}
              onClick={() => setActiveProductCategory(category)}
              key={category}
            >
              {category}
            </button>
          ))}
        </div>
        <div className="my-products-grid">
          {visibleProducts.map((product) => (
            <article className="my-product-card" key={product.name}>
              <img
                src={product.img}
                alt={`${product.name} built by Dean Da Dev`}
                loading="lazy"
              />
              <div className="my-product-body">
                <span>{product.tag}</span>
                <h3>{product.name}</h3>
                <p>{product.desc}</p>
                <div className="featured-project-tags">
                  {product.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </div>
                <div className="product-actions">
                  {product.url ? (
                    <a className="button button-primary button-small" href={product.url} target="_blank" rel="noopener noreferrer">{product.cta || 'View live site'}</a>
                  ) : (
                    <span className="button button-secondary button-small">{product.status}</span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </Section>}

      {/* Demo Sites */}
      {showWork('Industry Demos') && <Section>
        <SectionHeader eyebrow="Industry Demos" title="Ready-made demos for outreach." copy="Use these to show prospects exactly what their industry website could look like — before they commit to anything." />
        <div className="product-category-tabs demo-filters" role="group" aria-label="Filter demos by industry">
          {demoCategories.map((category) => <button type="button" key={category} aria-pressed={activeDemoCategory === category} aria-controls="demo-results" className={activeDemoCategory === category ? 'is-active' : ''} onClick={() => setActiveDemoCategory(category)}>{category}</button>)}
        </div>
        <p className="demo-filter-status" role="status">Showing {visibleDemos.length} {visibleDemos.length === 1 ? 'demo' : 'demos'}{` in ${activeDemoCategory.toLowerCase()}`}.</p>
        <div className="demo-grid" id="demo-results">
          {visibleDemos.map((demo) => (
            <div className="demo-card" key={demo.name}>
              {demo.img && <img className="demo-card-preview" src={demo.img} alt={`${demo.name} website preview`} width="960" height="600" loading="lazy" />}
              <div className="demo-card-header">
                <span>{demo.tag}</span>
                <p className="demo-industry">{demo.industry}</p>
              </div>
              <h3>{demo.name}</h3>
              <p>{demo.desc}</p>
              <div className="demo-card-links">
                <a href={demo.url} target="_blank" rel="noopener noreferrer" className="button button-primary button-small">View demo</a>
                {demo.sourceUrl && (
                  <a href={demo.sourceUrl} target="_blank" rel="noopener noreferrer" className="button button-secondary button-small">View source</a>
                )}
                {demo.adminUrl && (
                  <a href={demo.adminUrl} target="_blank" rel="noopener noreferrer" className="button button-secondary button-small">Admin demo</a>
                )}
              </div>
            </div>
          ))}
        </div>
      </Section>}

      {/* Client Work */}
      {showWork('Client Work') && <Section tone="dark">
        <SectionHeader eyebrow="Client Work" title="Projects built for real businesses." copy="Each one live, deployed, and in active use by the client." />
        <div className="portfolio-grid">
          {PORTFOLIO_APPS.map((app) => (
            <a className="portfolio-card" href={app.url} target="_blank" rel="noreferrer" key={app.name}>
              <img src={app.img} alt={`${app.name} — ${app.tag} built by Dean Da Dev`} loading="lazy" />
              <div>
                <span>{app.tag}</span>
                <h3>{app.name}</h3>
                <p>{app.desc}</p>
              </div>
            </a>
          ))}
        </div>
      </Section>}

      </div>

      <SocialProofBanner />
      <LeadCTA />
    </>
  );
}

const WEBSITE_TIERS = [
  {
    name: 'Launch Website',
    price: 'From £249',
    tagline: 'A clean, professional site to get you online and taking enquiries.',
    perfectFor: ['Sole traders', 'Startups', 'Freelancers'],
    features: ['Mobile-friendly design', '1–3 pages', 'Contact form', 'Basic SEO setup', 'Fast loading', 'Hosting guidance'],
  },
  {
    name: 'Core Website',
    price: 'From £399',
    tagline: 'A ready-made setup with your branding, built to look credible fast.',
    perfectFor: ['Electricians', 'Builders', 'Local shops'],
    features: ['Everything in Launch', 'Up to 5 pages', 'Logo & brand colours', 'Google Maps & reviews', '12 months support from launch'],
  },
  {
    name: 'Business Website',
    price: 'From £699',
    tagline: 'Custom-written content and stronger SEO for businesses ready to grow.',
    perfectFor: ['Personal trainers', 'Restaurants', 'Clinics'],
    features: ['Everything in Core', 'Custom-written content', 'SEO titles & meta descriptions', 'Analytics setup', 'One revision round'],
    featured: true,
  },
  {
    name: 'Elite Website',
    price: 'From £1,200',
    tagline: 'A complete, conversion-focused site for growing, multi-location businesses.',
    perfectFor: ['Growing businesses', 'Multi-location brands', 'Booking-led businesses'],
    features: ['Everything in Business', '8+ pages', 'Conversion-focused sections', 'Booking/intake forms', 'Security hardening', '12 months support from launch'],
  },
];

const APP_TIERS = [
  {
    name: 'Simple App / Tool', price: 'From £399', delivery: '3–7 days',
    tagline: 'For one focused idea, workflow, or proof of concept.',
    features: ['Calculators and quote generators', 'Simple dashboards', 'Internal business tools', 'Forms and workflows', 'AI-powered utilities', 'Simple customer portals'],
    cta: 'Discuss Your App',
  },
  {
    name: 'Starter Web App', price: 'From £699', delivery: '1–2 weeks', featured: true,
    tagline: 'For startups, small businesses, and first-time founders turning an idea into a real application.',
    features: ['Responsive custom UI', 'User signup, login and Firebase authentication', 'Database and user dashboard', 'Basic admin dashboard', 'Forms and data management', 'One main app workflow', 'Basic email notifications', 'Deployment and domain setup', 'Mobile-friendly design and basic security', '12 months support from launch'],
    cta: 'Build My App',
  },
  {
    name: 'Business Web App', price: 'From £999', delivery: '1–3 weeks',
    tagline: 'For more capable applications with multiple workflows or integrations.',
    features: ['Everything in Starter', 'Multiple dashboards or user roles', 'Booking functionality', 'Stripe and payments', 'File or image uploads', 'API integrations', 'Advanced admin controls', 'Email automation and analytics', 'More advanced database logic'],
    cta: 'Get a Quote',
  },
  {
    name: 'Advanced App / SaaS', price: 'From £1,499', delivery: 'Individually scoped',
    tagline: 'For larger platforms, SaaS products, and more advanced application ideas.',
    features: ['Subscription billing', 'Multiple user types and advanced permissions', 'Messaging or complex booking systems', 'AI integrations and automation', 'Third-party APIs', 'Larger admin systems', 'Advanced workflows', 'Complex Firebase or Cloudflare backends'],
    cta: 'Discuss Your Project',
  },
];

const PRICING_TRUST_POINTS = [
  ['🇬🇧', 'UK based', 'Working UK hours, no time zone headaches, no offshore handoffs.'],
  ['⚙️', 'Custom coded', 'No page-builder bloat unless you specifically want one — clean, fast code by default.'],
  ['🎯', 'No templates unless requested', 'Every site is designed around your business, not a recycled theme.'],
  ['💬', 'Direct communication', 'You talk to the developer building your site — no account managers.'],
  ['🛠️', 'Ongoing support', 'Help after launch is standard, not an upsell.'],
  ['⚡', 'Fast turnaround', 'Most websites launch in 1–3 weeks depending on scope.'],
];

const PRICING_COMPARE_ROWS = [
  ['Pages included', '1–3', 'Up to 5', 'Up to 5', '8+'],
  ['Mobile-friendly', '✓', '✓', '✓', '✓'],
  ['Contact/enquiry form', '✓', '✓', '✓', '✓'],
  ['Google Maps & reviews', '—', '✓', '✓', '✓'],
  ['Custom-written content', '—', '—', '✓', '✓'],
  ['SEO setup', 'Basic', 'Basic', 'Titles & meta descriptions', 'Stronger local SEO'],
  ['Analytics', '—', '—', '✓', '✓'],
  ['Revisions', '—', '—', '1 round', '2 rounds'],
  ['Support included', '12 months', '12 months', '12 months', '12 months'],
  ['Best for', 'Sole traders & startups', 'Local trades', 'Growing service businesses', 'Multi-location & booking-led'],
];

const PRICING_FAQS = [
  { q: 'How long does it take?', a: 'Most websites launch within 1–3 weeks. Focused app tools often take 3–7 days and many starter web apps take 1–2 weeks. Timings depend on the agreed scope and how quickly content and feedback arrive.' },
  { q: 'Do I own the website?', a: 'Yes. Once the full price has been paid, your agreed bespoke site, code and content are yours, with no ongoing licence fee to keep it live. If you pay monthly, ownership transfers after the final payment has cleared. Pre-existing developer code, reusable components, frameworks, libraries, third-party software and licensed assets stay under their own licences.' },
  { q: 'Do I need to pay everything upfront?', a: 'Not necessarily. You can pay in full, spread the same price over 12 monthly payments, or, on projects over £500, use milestone payments. The exact plan is agreed in writing before work begins.' },
  { q: 'How do monthly payments work?', a: 'Pay monthly splits the full package price into 12 equal payments, with no price difference compared with paying in full. Where the price does not divide evenly, the final payment is adjusted by a few pence so the total is always exactly the package price. It is a fixed 12-payment agreement, not a rolling subscription.' },
  { q: 'What does the included 12 months of support cover?', a: 'Bug fixes, minor content, image and layout changes, contact and opening hours updates, security and dependency updates, and technical help. New pages, new features, redesigns and integrations are quoted separately.' },
  { q: 'When does the 12-month support period start?', a: 'It starts when your finished website or app is officially launched and handed over, not when you order or pay, so a delayed build does not use up your support.' },
  { q: 'Can you redesign my current website?', a: 'Yes. Redesigns follow the same process as a new build — I review what you already have, keep what is working, and rebuild the rest around your existing content and branding.' },
  { q: 'Do you provide hosting?', a: 'Yes. Hosting guidance is included with every package. Hosting and domain costs are paid directly to the provider unless your package says otherwise.' },
  { q: 'Can you help with SEO?', a: 'Yes. Every package includes basic on-page SEO (titles, meta descriptions, structure), and the Business and Elite tiers add deeper, keyword-focused SEO work.' },
];


const SUPPORT_INCLUDED = {
  website: ['Minor text and content changes', 'Image replacements', 'Contact information updates', 'Business opening hours updates', 'Minor layout adjustments', 'Bug fixes', 'Security and dependency updates where applicable', 'Technical assistance', 'General website maintenance'],
  app: ['Bug fixes', 'Minor UI adjustments', 'Minor content changes', 'Technical maintenance', 'Security updates', 'Compatibility fixes', 'General technical support'],
};

const SUPPORT_QUOTED_SEPARATELY = ['New website pages', 'New application features', 'Major redesigns', 'New integrations', 'Significant functionality changes', 'Additional modules', 'Completely new development work'];

const BOTH_OPTIONS_INCLUDE = {
  website: ['Custom website development', '12 months of support', '12 months of minor updates', 'Bug fixes and technical assistance', 'Source-code ownership once fully paid'],
  app: ['Custom app development', '12 months of support', '12 months of minor updates', 'Bug fixes and technical assistance', 'Source-code ownership once fully paid'],
};

function PaymentOptions({ tier, kind }) {
  const openContactModal = useContactModal();
  const [mode, setMode] = useState('full');
  const price = parsePackagePrice(tier.price);
  const plan = price ? describeMonthlyPlan(price) : null;
  const groupName = `pay-${tier.name.replace(/\W+/g, '-').toLowerCase()}`;
  const label = kind === 'app' ? 'app' : 'website';

  if (!plan) return null;

  function enquire() {
    const choice = mode === 'monthly'
      ? `Pay monthly (${PLAN_MONTHS} payments, from ${plan.monthly}/month)`
      : `Pay in full (${tier.price})`;
    openContactModal(`Hi Dean, I'm interested in the ${tier.name} package and would like to ${mode === 'monthly' ? 'spread the cost over 12 months' : 'pay in full'}.\n\nPayment option: ${choice}\n\nAbout my project: `);
  }

  return (
    <div className="pay-options">
      <p className="pay-options-label">Choose how you’d like to pay:</p>
      <div className="pay-options-grid" role="radiogroup" aria-label={`Payment option for ${tier.name}`}>
        <label className={`pay-option${mode === 'full' ? ' selected' : ''}`}>
          <input type="radio" name={groupName} value="full" checked={mode === 'full'} onChange={() => setMode('full')} />
          <span className="pay-option-title">Pay in full</span>
          <strong>{tier.price}</strong>
          <span className="pay-option-note">One-off payment</span>
        </label>
        <label className={`pay-option${mode === 'monthly' ? ' selected' : ''}`}>
          <input type="radio" name={groupName} value="monthly" checked={mode === 'monthly'} onChange={() => setMode('monthly')} />
          <span className="pay-option-title">Pay monthly</span>
          <strong>From {plan.monthly}<small>/month</small></strong>
          <span className="pay-option-note">{PLAN_MONTHS}-month payment agreement</span>
        </label>
      </div>
      {mode === 'monthly' && (
        <p className="pay-option-detail">{plan.detail}. Total {plan.total}, the same as paying in full. The final price is confirmed with your scope, and the 12 payments are agreed in writing before work starts.</p>
      )}
      <p className="pay-includes-label">Included with both options:</p>
      <ul className="price-checklist pay-includes">
        {BOTH_OPTIONS_INCLUDE[kind].map((item) => <li key={item}>{item}</li>)}
      </ul>
      <button type="button" className="button button-primary" onClick={enquire}>
        {mode === 'monthly' ? `Enquire about monthly ${label}` : 'Get My Scope & Price'}
      </button>
    </div>
  );
}

function SupportBoundaries() {
  return (
    <>
      <div className="support-grid">
        <article className="support-card">
          <h3>Website support includes</h3>
          <ul className="price-checklist">{SUPPORT_INCLUDED.website.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
        <article className="support-card">
          <h3>App support includes</h3>
          <ul className="price-checklist">{SUPPORT_INCLUDED.app.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
        <article className="support-card support-card-limits">
          <h3>Quoted separately</h3>
          <p>Support and minor updates are not unlimited development. These are scoped and priced before any work begins:</p>
          <ul className="support-limits">{SUPPORT_QUOTED_SEPARATELY.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
      </div>
      <p className="scope-note">Your 12 months of support starts when the finished website or app is officially launched and handed over, not when you pay or when development begins. Pay in full and pay monthly customers receive exactly the same support. Hosting, domains and third-party services are separate unless your package says otherwise.</p>
    </>
  );
}

function PricingPage({ navigate }) {
  const openContactModal = useContactModal();

  return (
    <>
      <Hero
        eyebrow="Pricing"
        title="Website and web app development prices in the UK."
        copy="Websites from £249. Working web apps from £699. Professional websites and custom apps without agency overhead — built, deployed, and ready to use in weeks, not months."
        primary={['Get an honest scope estimate', '#pricing']}
        secondary={['Book a free 15-minute call', BOOKING_URL]}
        primaryAction={openContactModal}
        compact
        navigate={navigate}
      />

      <div className="availability-banner">Currently booking new projects · Fixed scope agreed before work begins</div>

      <Section>
        <SectionHeader eyebrow="Monthly Payments" title="Your Website or App. Now Available with Monthly Payments." copy="Professional websites and applications without the large upfront cost. Choose to pay in full or spread your development costs over 12 months. Every project includes 12 months of support and minor updates." />
        <p className="support-tagline">Build it. Launch it. We’ll help you maintain it.</p>
        <p className="scope-note">The same development quality, the same deliverables and the same ownership rights, whichever way you choose to pay. There is no price difference between the two options.</p>
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="Affordable Custom Software" title="Turn your idea into a real working app from £699." copy="A lean modern development process keeps costs realistic for sole traders, small businesses, side-hustlers and first-time founders—without compromising professional delivery." />
        <div className="pricing-highlights" aria-label="Key pricing highlights">
          <div><strong>£249</strong><span>Websites from</span></div>
          <div><strong>£699</strong><span>Working web apps from</span></div>
          <div><strong>1–2 weeks</strong><span>Typical starter app delivery</span></div>
          <div><strong>Direct</strong><span>Work with the developer</span></div>
        </div>
      </Section>

      <Section>
        <div id="pricing" className="anchor-target" />
        <SectionHeader eyebrow="Web App Development" title="Professional apps at realistic starting prices." copy="Each package is designed for a defined type of project. Your exact functionality, final price, and delivery window are agreed before development begins." />
        <div className="app-pricing-grid">
          {APP_TIERS.map((tier) => (
            <div className={`pricing-card-v2 app-pricing-card${tier.featured ? ' featured' : ''}`} key={tier.name}>
              {tier.featured && <span className="pricing-card-badge">Most popular</span>}
              <h3>{tier.name}</h3>
              <p className="pricing-card-tagline">{tier.tagline}</p>
              <strong className="pricing-card-price">{tier.price}</strong>
              <p className="delivery-line"><span>Typical delivery</span>{tier.delivery}</p>
              <ul className="price-checklist">{tier.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
              <PaymentOptions tier={tier} kind="app" />
            </div>
          ))}
        </div>
        <p className="scope-note"><strong>Prices depend on scope and complexity.</strong> Larger or more complex platforms are individually scoped.</p>
      </Section>

      <SocialProofBanner />

      <Section>
        <SectionHeader
          eyebrow="Website Packages"
          title="Pick a starting point, not a final decision."
          copy="Every package below is a starting point for a conversation, not a fixed quote — the exact price depends on your pages and features, confirmed on a free call before anything is agreed."
        />
        <div className="pricing-grid-v2">
          {WEBSITE_TIERS.map((tier) => (
            <div className={`pricing-card-v2${tier.featured ? ' featured' : ''}`} key={tier.name}>
              {tier.featured && <span className="pricing-card-badge">Most popular</span>}
              <h3>{tier.name}</h3>
              <p className="pricing-card-tagline">{tier.tagline}</p>
              <strong className="pricing-card-price">{tier.price}</strong>
              <div className="perfect-for">
                <span className="perfect-for-label">Perfect for:</span>
                {tier.perfectFor.map((p) => <span className="tool-badge" key={p}>{p}</span>)}
              </div>
              <ul className="price-checklist">
                {tier.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
              <PaymentOptions tier={tier} kind="website" />
            </div>
          ))}
        </div>
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="Compare Packages" title="See exactly what's included at each level." />
        <div className="compare-table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                {WEBSITE_TIERS.map((tier) => <th scope="col" key={tier.name}>{tier.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {PRICING_COMPARE_ROWS.map(([label, ...values]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {values.map((v, i) => <td key={WEBSITE_TIERS[i].name}>{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section>
        <SectionHeader eyebrow="Why Choose Dean Da Dev" title="A direct line to the person actually building your site." copy="No account managers, no offshore handoffs, no templates unless you ask for one." />
        <div className="benefits-grid">
          {PRICING_TRUST_POINTS.map(([icon, title, copy]) => (
            <div className="benefit-card" key={title}>
              <div className="benefit-icon" aria-hidden="true">{icon}</div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="A Simple, Protected Process" title="Clear scope before any development begins." copy="Simple starting prices do not mean unlimited features. You will always know what is included before committing." />
        <ol className="scope-steps">
          <li><span>1</span><strong>You explain the idea.</strong></li>
          <li><span>2</span><strong>We agree the required functionality.</strong></li>
          <li><span>3</span><strong>I provide the final scope and price.</strong></li>
          <li><span>4</span><strong>Development starts after approval.</strong></li>
        </ol>
        <p className="scope-callout">Need something outside the package? No problem. I'll quote it before any additional work begins.</p>
      </Section>

      <Section>
        <SectionHeader eyebrow="Flexible Payments" title="Start your app without paying everything upfront." copy="For projects over £500, milestone payments can spread the build cost across clear stages." />
        <div className="milestone-card">
          <div><span>To begin</span><strong>£249</strong></div><div><span>Working preview</span><strong>£225</strong></div><div><span>At launch</span><strong>£225</strong></div>
        </div>
        <p className="scope-note">Example for a £699 project. Actual milestone amounts may vary depending on the project and are agreed in advance.</p>
        <p className="scope-note">Prefer smaller payments? Choose “Pay monthly” on any package above to spread the full price over 12 months instead. Milestone payments and the 12-month plan are alternatives, not a combination.</p>      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="Modern, Lean Development" title="Why does it cost less?" copy="Traditional software projects often involve several people, lengthy processes, and substantial overhead. I use a modern development stack and AI-assisted tools to move faster. You pay for the finished result — not unnecessary development hours." />
        <div className="responsibility-grid">
          {['Architect the application', 'Review the code', 'Build the frontend and backend', 'Configure infrastructure', 'Test functionality', 'Handle deployment and remain responsible'].map((item) => <div key={item}>✓ {item}</div>)}
        </div>
        <div className="value-comparison">
          <article><span>Traditional agency</span><strong>£5,000–£20,000+</strong><p>4–12+ weeks<br />Multiple layers of management<br />Higher overhead</p></article>
          <article className="value-comparison-featured"><span>Dean Da Dev</span><strong>Apps from £699</strong><p>Often 1–2 weeks<br />Work directly with the developer<br />Lean modern development process</p></article>
        </div>
        <p className="scope-note scope-note-dark">Prices and timelines depend on scope and complexity. Not every app can be built for £699.</p>
      </Section>

      <Section>
        <SectionHeader eyebrow="Included With Every Project" title="12 months of support and minor updates, included." copy="Whether you pay in full or monthly, your website or app comes with 12 months of support after launch. Here is exactly what that covers, and what is quoted separately." />
        <SupportBoundaries />
      </Section>

      <Section tone="dark">
        <SectionHeader eyebrow="FAQ" title="Common questions before you get in touch." />
        <FAQList faqs={PRICING_FAQS} />
      </Section>

      <ServiceDirectory navigate={navigate} />

      <section className="lead-cta">
        <div>
          <p className="eyebrow">Still deciding?</p>
          <h2>Get an honest scope and price before you commit.</h2>
          <p>Tell me your idea and I’ll explain the sensible first version, likely cost and next step—without pressure.</p>
        </div>
        <div className="button-row">
          <button type="button" className="button button-primary" onClick={openContactModal}>Get My Scope &amp; Price</button>
          <a className="button button-secondary" href={BOOKING_URL}>Book a call</a>
        </div>
      </section>
    </>
  );
}

function DiscoveryCallPage({ navigate }) {
  return (
    <>
      <Hero
        eyebrow="Discovery Call"
        title="Book a call with Dean Da Dev."
        copy="Tell me what you want to build, where you are now, and what outcome matters. I will help you shape the next sensible step."
        primary={['Open booking form', '#booking']}
        secondary={['View pricing', '/pricing']}
        navigate={navigate}
      />
      <Section className="booking-section">
        <div id="booking" />
        <SectionHeader eyebrow="Booking" title="Choose a time that works." copy="The booking flow is shown here on the Dean Da Dev domain. If it does not load, use the fallback button below." />
        <div className="booking-frame-wrap">
          <iframe
            title="Dean Da Dev discovery call booking"
            src={BOOKING_EMBED_URL}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <div className="center-gap">
          <a className="button button-secondary" href={BOOKING_EMBED_URL} target="_blank" rel="noreferrer">Open booking in a new tab</a>
        </div>
      </Section>
      <Section>
        <SectionHeader eyebrow="Or send a message" title="Prefer to write instead of booking a call?" copy="Send the details of your project and Dean will reply personally, usually within a day." />
        <div className="contact-page-layout">
          <ContactForm title="Send a message" copy="Tell me a bit about what you need — I'll reply personally, usually within a day." />
          <aside className="mini-panel">
            <h2>Location & hours</h2>
            <p>Based in {BUSINESS_LOCATION}, working with businesses across the UK.</p>
            <p>{BUSINESS_HOURS}</p>
            <p><a href={`tel:${PHONE_NUMBER}`}>{PHONE_DISPLAY}</a> · <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp</a></p>
            <a className="button button-secondary" href={GBP_URL} target="_blank" rel="noopener noreferrer">View on Google</a>
            <div className="map-embed-wrap">
              <iframe
                title="Dean Da Dev location map"
                src={MAP_EMBED_URL}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </aside>
        </div>
      </Section>
    </>
  );
}

function BlogPage({ navigate }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const featured = BLOG_POSTS.slice(0, 3);
  const visiblePosts = activeCategory === 'All' ? BLOG_POSTS : BLOG_POSTS.filter((post) => post.category === activeCategory);
  const popular = [BLOG_POSTS[2], BLOG_POSTS[0], BLOG_POSTS[10], BLOG_POSTS[11]];

  return (
    <>
      <section className="blog-hero">
        <div className="hero-bg" />
        <div className="blog-hero-inner">
          <p className="eyebrow">dean-da-dev Blog</p>
          <h1>Web Design Tips for Small Businesses</h1>
          <p>Helpful advice on building faster, better, and more professional websites for local businesses.</p>
          <div className="button-row">
            <Button href="#latest-posts" navigate={navigate}>View Latest Posts</Button>
            <Button href="/contact" variant="secondary" navigate={navigate}>Work With dean-da-dev</Button>
          </div>
        </div>
      </section>

      <Section tone="dark">
        <SectionHeader eyebrow="Featured Posts" title="Start with the decisions that shape a better website." copy="Practical guides for cost, redesigns, speed, bookings, local SEO, and better enquiry journeys." />
        <div className="featured-post-grid">
          {featured.map((post) => <FeaturedBlogCard post={post} navigate={navigate} key={post.slug} />)}
        </div>
      </Section>

      <Section className="blog-list-section">
        <div id="latest-posts" className="anchor-target" />
        <SectionHeader eyebrow="Latest Articles" title="Browse web design guides by topic." copy="Filter the blog by the problem you are trying to solve: speed, SEO, redesigns, booking systems, industry websites, or free tools." />
        <BlogCategoryFilter activeCategory={activeCategory} onChange={setActiveCategory} />
        <div className="blog-content-layout">
          <div className="blog-grid">
            {visiblePosts.map((post) => <BlogCard post={post} navigate={navigate} key={post.slug} />)}
          </div>
          <BlogSidebar popular={popular} navigate={navigate} />
        </div>
      </Section>

      <section className="blog-service-cta">
        <div className="blog-service-cta-inner">
          <p className="eyebrow">Website Project</p>
          <h2>Need a better website for your business?</h2>
          <p>dean-da-dev builds premium, mobile-friendly websites that help local businesses look professional, build trust, and get more enquiries.</p>
          <Button href="/contact" navigate={navigate}>Start Your Website Project</Button>
        </div>
      </section>
    </>
  );
}

function BlogCategoryFilter({ activeCategory, onChange }) {
  const options = ['All', ...BLOG_CATEGORIES].map((category) => ({
    category,
    count: category === 'All' ? BLOG_POSTS.length : BLOG_POSTS.filter((post) => post.category === category).length,
  }));

  return (
    <div className="tool-filter blog-filter" aria-label="Filter blog posts by category">
      {options.map(({ category, count }) => (
        <button
          className={activeCategory === category ? 'active' : ''}
          type="button"
          onClick={() => onChange(category)}
          aria-pressed={activeCategory === category}
          key={category}
        >
          <span>{category}</span>
          <strong>{count}</strong>
        </button>
      ))}
    </div>
  );
}

function FeaturedBlogCard({ post, navigate }) {
  return (
    <article className="featured-post-card">
      <BlogImage post={post} />
      <div>
        <span>{post.category}</span>
        <h3>{post.title}</h3>
        <p>{post.excerpt}</p>
        <small>{post.readTime}</small>
        <Button href={post.path} variant="secondary" navigate={navigate}>Read Article</Button>
      </div>
    </article>
  );
}

function BlogCard({ post, navigate }) {
  return (
    <article className="blog-card">
      <a href={post.path} onClick={(event) => handleLink(event, post.path, navigate)} aria-label={`Read ${post.title}`}>
        <BlogImage post={post} />
      </a>
      <div className="blog-card-body">
        <span>{post.category}</span>
        <h3><a href={post.path} onClick={(event) => handleLink(event, post.path, navigate)}>{post.title}</a></h3>
        <p>{post.excerpt}</p>
        <div className="blog-card-meta">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          <small>{post.readTime}</small>
        </div>
        <a className="read-more-link" href={post.path} onClick={(event) => handleLink(event, post.path, navigate)}>Read more</a>
      </div>
    </article>
  );
}

function BlogSidebar({ popular, navigate }) {
  return (
    <aside className="blog-sidebar" aria-label="Blog resources">
      <div className="blog-sidebar-panel">
        <h2>Popular articles</h2>
        {popular.map((post) => (
          <a href={post.path} onClick={(event) => handleLink(event, post.path, navigate)} key={post.slug}>{post.title}</a>
        ))}
      </div>
      <div className="blog-sidebar-panel">
        <h2>Free tools</h2>
        <p>Compress images, check file sizes, convert WebP files, and plan website budgets.</p>
        <Button href="/tools" navigate={navigate}>Open Free Tools</Button>
      </div>
      <div className="blog-sidebar-panel">
        <h2>Web design services</h2>
        <p>Need the site reviewed, redesigned, or built properly? Start with a short project conversation.</p>
        <Button href="/services" variant="secondary" navigate={navigate}>View Services</Button>
        <a href="/contact" onClick={(event) => handleLink(event, '/contact', navigate)}>Contact dean-da-dev</a>
      </div>
    </aside>
  );
}

function BlogPostPage({ route, navigate }) {
  const post = route.post;
  const related = relatedBlogPosts(post);

  return (
    <>
      <section className="blog-post-hero">
        <div className="blog-post-hero-inner">
          <Breadcrumbs items={[['Home', '/'], ['Blog', '/blog'], [post.title, post.path]]} navigate={navigate} />
          <p className="eyebrow">{post.category}</p>
          <h1>{post.title}</h1>
          <p>{post.excerpt}</p>
          <div className="blog-post-meta">
            <span>{post.author}</span>
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            <span>{post.readTime}</span>
          </div>
        </div>
      </section>

      <Section className="blog-article-section">
        <div className="blog-article-layout">
          <article className="blog-article">
            <BlogImage post={post} />
            <p className="blog-intro">{introForPost(post)}</p>
            <nav className="table-of-contents" aria-label="Table of contents">
              <h2>Table of contents</h2>
              {post.sections.map(([heading]) => <a href={`#${slugify(heading)}`} key={heading}>{heading}</a>)}
              <a href="#faq">FAQs</a>
            </nav>
            {post.sections.map(([heading, copy], index) => (
              <section id={slugify(heading)} key={heading}>
                <h2>{heading}</h2>
                <p>{copy}</p>
                {index === 2 && (
                  <div className="article-note">
                    <h3>Helpful next step</h3>
                    <p>Use the linked dean-da-dev tools to check the basics, then get professional help when the issue affects enquiries, speed, or trust.</p>
                  </div>
                )}
              </section>
            ))}
            <div className="article-links-panel">
              <h2>Useful links for this topic</h2>
              <div>
                {post.toolLinks.map((href) => <ArticleInternalLink href={href} navigate={navigate} key={href} />)}
                <ArticleInternalLink href="/services" navigate={navigate} label="Web design services" />
                <ArticleInternalLink href="/contact" navigate={navigate} label="Contact dean-da-dev" />
              </div>
            </div>
            <section className="article-cta">
              <h2>{post.cta}</h2>
              <p>Get a website that is clear, fast, mobile-friendly, and connected to the way your customers actually make decisions.</p>
              <Button href="/contact" navigate={navigate}>Start Your Website Project</Button>
            </section>
            <section id="faq" className="article-faq">
              <h2>FAQs</h2>
              <FAQList faqs={post.faqs.map(([q, a]) => ({ q, a }))} />
            </section>
            <section className="author-box">
              <img src="/images/dean.webp" alt="Dean from dean-da-dev" loading="lazy" />
              <div>
                <h2>{post.author}</h2>
                <p>{post.authorBio}</p>
              </div>
            </section>
          </article>
          <aside className="related-posts">
            <h2>Related posts</h2>
            {related.map((item) => (
              <a href={item.path} onClick={(event) => handleLink(event, item.path, navigate)} key={item.slug}>
                <span>{item.category}</span>
                <strong>{item.title}</strong>
              </a>
            ))}
          </aside>
        </div>
      </Section>
    </>
  );
}

function BlogImage({ post }) {
  return (
    <figure className="blog-image">
      <img src={post.image.src} alt={`${post.title} - ${post.image.alt}`} loading="lazy" />
    </figure>
  );
}

function ArticleInternalLink({ href, navigate, label }) {
  return <a href={href} onClick={(event) => handleLink(event, href, navigate)}>{label || labelForInternalLink(href)}</a>;
}

function ResourcesPage({ navigate }) {
  const guides = resourceGuides();
  const [activeCategory, setActiveCategory] = useState('business-tools');
  const filteredGuides = guides.filter((guide) => guide.categories.includes(activeCategory));
  const activeLabel = categories.find((category) => category.slug === activeCategory)?.label || 'Business';

  return (
    <>
      <Hero eyebrow="Resources" title="Guides that help businesses plan better digital projects." copy="Every guide supports a tool, answers search intent, and builds confidence before a client conversation." primary={['Explore tools', '/free-tools']} secondary={['Hire Dean', BOOKING_URL]} navigate={navigate} />
      <Section>
        <SectionHeader eyebrow={`${activeLabel} Guides`} title="Filter guides by the thing you are trying to plan." copy="Choose one category at a time so mobile visitors do not have to scroll through every resource card." />
        <ResourceFilter activeCategory={activeCategory} onChange={setActiveCategory} guides={guides} />
        <div className="resource-grid">{filteredGuides.map((guide) => <a className="resource-card" href={guide.path} onClick={(event) => handleLink(event, guide.path, navigate)} key={guide.path}><span>{guide.toolName}</span><h3>{guide.title}</h3><p>{guide.description}</p></a>)}</div>
      </Section>
    </>
  );
}

function ResourceFilter({ activeCategory, onChange, guides }) {
  const options = categories.map((category) => ({
    ...category,
    count: guides.filter((guide) => guide.categories.includes(category.slug)).length,
  })).filter((category) => category.count > 0);

  return (
    <div className="tool-filter resource-filter" aria-label="Filter resource guides by category">
      {options.map((option) => (
        <button
          className={activeCategory === option.slug ? 'active' : ''}
          type="button"
          onClick={() => onChange(option.slug)}
          key={option.slug}
          aria-pressed={activeCategory === option.slug}
          aria-label={`Show ${option.label} guides`}
        >
          <span>{option.label}</span>
          <strong>{option.count}</strong>
        </button>
      ))}
    </div>
  );
}

function GuidePage({ route, navigate }) {
  const guide = route.guide;
  return <><Hero eyebrow="Resource Guide" title={guide.title} copy={guide.description} primary={['Use related tool', guide.toolPath]} secondary={['Book a call', BOOKING_URL]} navigate={navigate} /><Section><article className="guide-article"><h2>What to know first</h2><p>{guide.body}</p><h2>How to use the tool</h2><p>{guide.howToUse}</p><h2>When to get expert help</h2><p>{guide.expertHelp}</p></article></Section><LeadCTA /></>;
}

function LocationsHubPage({ navigate }) {
  const index = geo.buildGeoIndex(locationAreas);
  const { londonHub, englandHub } = index;
  const cards = [
    [londonHub, `All ${londonHub.boroughs.length} boroughs and ${index.londonAreaPages.length}+ local areas, from Stratford to Croydon.`],
    [englandHub, `${englandHub.regions.length} regions, counties and ${index.countyPages.reduce((total, county) => total + county.towns.length, 0)}+ towns across England.`],
  ];
  return (
    <>
      <Hero
        eyebrow="Areas Covered"
        title="Website design for businesses across London and England."
        copy="Based in Stratford, East London, working with local businesses across London and England at the same fixed prices in every area."
        primary={['Book a discovery call', BOOKING_URL]}
        secondary={['See pricing', '/pricing']}
        navigate={navigate}
      />
      <Section>
        <SectionHeader eyebrow="Coverage" title="Choose London or England." copy="Pick a borough, region, county or town for a page written around that area." />
        <div className="resource-grid">
          {cards.map(([page, copy]) => (
            <a className="resource-card" href={page.path} onClick={(event) => handleLink(event, page.path, navigate)} key={page.path}>
              <span>Area</span>
              <h3>{page.name}</h3>
              <p>{copy}</p>
            </a>
          ))}
        </div>
      </Section>
      <Section>
        <SectionHeader eyebrow="Closest to home" title="Areas near Stratford." copy="Pick your area for a page written about the businesses and high streets nearby." />
        <div className="resource-grid">
          {locationAreas.map((area) => (
            <a className="resource-card" href={`/areas/${area.slug}`} onClick={(event) => handleLink(event, `/areas/${area.slug}`, navigate)} key={area.slug}>
              <span>Area</span>
              <h3>{area.name}</h3>
              <p>{area.intro}</p>
            </a>
          ))}
        </div>
      </Section>
      <LeadCTA />
    </>
  );
}

// One template for every London/England location page (hubs, boroughs, areas, regions,
// counties, towns). The content is built in geoPages.js; the layout reuses the same
// sections as the service pages so these pages look like the rest of the site.
function GeoPage({ route, navigate }) {
  const page = route.geoPage;
  const project = servicePages[0].project;
  const [localPicture, ...expectations] = [...new Set(page.paragraphs)];
  const openContactModal = useContactModal();
  return (
    <>
      <Hero eyebrow={page.eyebrow} title={page.h1} copy={page.lede} primary={['Discuss your project', '#project-enquiry']} primaryAction={openContactModal} secondary={['Compare prices', '/pricing']} compact navigate={navigate} />
      <Section className="geo-answer">
        <SectionHeader eyebrow="Local web design" title={`${page.name}: the short answer.`} copy={page.quickAnswer} />
        <div className="geo-overview">
          <aside className="value-card geo-facts" aria-label={`About ${page.name}`}>
            <h2>Your area</h2>
            <dl>
              {page.facts.filter(([label]) => label !== 'Based in').slice(0, 6).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          </aside>
          <article className="guide-article geo-context">
            <h2>The local picture</h2>
            <p>{localPicture}</p>
            {expectations.length > 0 && <h2>What to expect</h2>}
            {expectations.map((text) => <p key={text}>{text}</p>)}
          </article>
        </div>
      </Section>
      <ProjectProofSection project={project} navigate={navigate} />
      <Section>
        <div className="geo-work">
          <article className="guide-article">
            <h2>Work directly with a UK freelance developer</h2>
            <p>Dean Burt is based in {BUSINESS_LOCATION}, working with businesses in {page.name} and across the UK. Start with a free discovery conversation about your requirements, budget and timeline. The deliverables, final price and release plan are agreed before work begins.</p>
            <p><a href="/about" onClick={(event) => handleLink(event, '/about', navigate)}>Meet Dean</a>, <a href="/pricing" onClick={(event) => handleLink(event, '/pricing', navigate)}>compare development packages</a> or <a href={BOOKING_URL} onClick={(event) => handleLink(event, BOOKING_URL, navigate)}>book a discovery call</a>. Open {BUSINESS_HOURS}.</p>
          </article>
          {page.mapQuery && (
            <div className="map-embed-wrap">
              <iframe
                title={`Map of ${page.name}`}
                src={`https://www.google.com/maps?q=${encodeURIComponent(page.mapQuery)}&output=embed`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          )}
        </div>
      </Section>
      <Section tone="dark">
        <SectionHeader eyebrow="FAQ" title={`Questions from ${page.name} businesses.`} />
        <FAQList faqs={page.faqs} />
      </Section>
      <Section>
        <div className="geo-links">
          {page.linkGroups.map((group) => (
            <div key={group.title}>
              <p className="eyebrow">{group.eyebrow}</p>
              <h2>{group.title}</h2>
              <ul>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} onClick={(event) => handleLink(event, item.href, navigate)}>
                      {item.name}
                      {item.blurb && <small>{item.blurb}</small>}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <ServiceDirectory navigate={navigate} />
      <LeadCTA />
    </>
  );
}

function PrivacyPolicyPage({ navigate }) {
  return (
    <>
      <Hero
        eyebrow="Privacy Policy"
        title="How your information is handled."
        copy={`Last updated ${formatDate(new Date().toISOString())}. This page explains what Dean Da Dev collects, why, and how to get in touch about it.`}
        primary={['Back to home', '/']}
        secondary={['Contact Dean', '/contact']}
        navigate={navigate}
      />
      <Section>
        <article className="guide-article">
          <h2>Who this covers</h2>
          <p>This policy applies to dean-da-dev.co.uk, operated by Dean Burt, a UK-based sole trader ({BUSINESS_LOCATION}). If you have any question about this policy, email dean@dean-da-dev.co.uk.</p>

          <h2>What is collected</h2>
          <p>When you submit the contact form or request a quote, the name, email, phone number, and message you provide are sent to a contact-handling service (a Cloud Function on Google's infrastructure) so Dean can reply to your enquiry. No account is created and no payment details are collected on this site.</p>

          <h2>The free tools</h2>
          <p>The free tools on this site (calculators, generators, converters, and formatters) run entirely in your browser. Files, text, and numbers you enter into a tool are processed locally and are never uploaded to a server.</p>

          <h2>Cookies and analytics</h2>
          <p>This site does not currently run third-party analytics or advertising cookies. Two embedded third-party services are used where relevant: a booking widget for scheduling discovery calls, and a Google Maps embed for location. Each is provided by its own operator and may set its own cookies under its own privacy policy, independent of this site.</p>

          <h2>How long information is kept</h2>
          <p>Enquiry details are kept only as long as needed to respond to your enquiry and, where a project goes ahead, to deliver it. You can request that your information be deleted at any time by emailing dean@dean-da-dev.co.uk.</p>

          <h2>Your rights</h2>
          <p>Under UK GDPR you can ask what information is held about you, ask for it to be corrected or deleted, or object to how it is used. To exercise any of these rights, email dean@dean-da-dev.co.uk.</p>
        </article>
      </Section>
      <LeadCTA />
    </>
  );
}

function TermsPage({ navigate }) {
  return (
    <>
      <Hero
        eyebrow="Terms & Conditions"
        title="The terms behind working with Dean Da Dev."
        copy={`Last updated ${formatDate(new Date().toISOString())}. Plain-English terms for the free tools and for commissioned project work.`}
        primary={['Back to home', '/']}
        secondary={['Contact Dean', '/contact']}
        navigate={navigate}
      />
      <Section>
        <article className="guide-article">
          <h2>Who this covers</h2>
          <p>These terms apply to dean-da-dev.co.uk and to project work carried out by Dean Burt, trading as Dean Da Dev, a UK-based sole trader ({BUSINESS_LOCATION}).</p>

          <h2>The free tools</h2>
          <p>The calculators, generators, converters, and formatters on this site are provided free of charge, as-is, with no guarantee of uninterrupted availability or fitness for a particular purpose. They are intended as planning aids, not professional, legal, or financial advice.</p>

          <h2>Project work</h2>
          <p>A discovery call is free and no-obligation. Commissioned work (websites, apps, AI tools, and automation) is quoted at a fixed price agreed in writing before any work begins, based on the scope discussed. Changes to that scope may affect the price and timeline, and will be agreed before extra work starts.</p>

          <h2>Payment</h2>
          <p>Payment terms (typically a deposit before work begins and a final payment before launch or handover) are confirmed for each project individually before work starts. Specific schedules are set out in the project quote or agreement, not on this page.</p>

          <h2>Paying monthly (12-month payment agreement)</h2>
          <p>Eligible website and app packages can be paid for in full or spread over 12 monthly payments. Both options buy exactly the same package at the same total price, and the monthly amount is the agreed total divided by 12. Where the total does not divide evenly, the final payment is adjusted by a few pence so the 12 payments add up to exactly the agreed price. This is a fixed 12-payment agreement for a defined total, not a rolling subscription, and it is confirmed in writing, with the total price, each payment amount and the payment dates, before any work starts.</p>

          <h2>Missed or failed payments</h2>
          <p>If a monthly payment fails or is missed, you will be contacted and given a reasonable chance to put it right. If a payment is still outstanding 14 days after that reminder, work, support and updates may be paused until the account is up to date. A missed payment does not change the total price, and nothing is counted as paid until the payment has actually been received.</p>

          <h2>Delays and cancellation</h2>
          <p>If a project is delayed by Dean Da Dev, the start of your payment schedule moves back to match. If it is delayed by late content, feedback or approvals, the schedule continues as agreed. You may cancel a project at any time. If work has already started, you will pay for the work completed up to the date of cancellation (agreed in writing), less any payments already made, and any payments you have made beyond that amount will be refunded. If you are a consumer, your statutory rights, including any right to cancel, are not affected by these terms.</p>

          <h2>Ownership</h2>
          <p>Once a project is paid for in full, the resulting code, design, and any accounts created for it belong to the client. Until final payment is made, ownership remains with Dean Da Dev.</p>
          <p>For monthly customers, ownership transfers after the final payment has cleared. Ownership covers your agreed bespoke work. It does not cover pre-existing developer code, reusable components, frameworks and libraries, third-party software or licensed assets, which remain under their own licences. Hosting, domains and third-party services are separate from the project price unless your package says otherwise.</p>

          <h2>Included support and minor updates</h2>
          <p>Every website and app development package includes 12 months of support and minor updates, whether you pay in full or monthly. The 12 months start when the finished website or app is officially launched and handed over, not on the date you order or pay. Website support covers minor text and content changes, image replacements, contact information and opening hours updates, minor layout adjustments, bug fixes, security and dependency updates where applicable, technical assistance and general maintenance. App support covers bug fixes, minor UI adjustments, minor content changes, technical maintenance, security updates, compatibility fixes and general technical support.</p>
          <p>Support and minor updates are not unlimited development. New website pages, new application features, major redesigns, new integrations, significant functionality changes, additional modules and completely new development work are additional development and are quoted separately before any work begins. When the 12 months end, included support stops. Your site or app keeps working, and you can ask for further support or additional development as quoted work at any time.</p>

          <h2>Liability</h2>
          <p>Dean Da Dev takes reasonable care in every build but cannot guarantee specific business outcomes (such as traffic, enquiries, or sales) from a website, app, or tool, since those depend on many factors outside development quality alone.</p>

          <h2>Changes to these terms</h2>
          <p>These terms may be updated from time to time to reflect how the business operates. The version on this page is always the current one.</p>

          <h2>Questions</h2>
          <p>For anything not covered here, email dean@dean-da-dev.co.uk.</p>
        </article>
      </Section>
      <LeadCTA />
    </>
  );
}

function TemplatesPage({ navigate }) {
  const templates = [
    ['Invoice Template', 'Create a client-ready invoice structure with line items, VAT, totals, and payment terms.', '/free-tools/invoice-generator'],
    ['Freelance Quote Template', 'Build a clear quote with scope, timeline, investment, and next steps.', '/free-tools/freelance-quote-generator'],
    ['Project Budget Template', 'Estimate team time, integrations, risk buffer, and delivery cost.', '/free-tools/project-cost-calculator'],
    ['SEO Metadata Template', 'Create page titles, descriptions, Open Graph tags, and schema snippets.', '/seo-tools'],
  ];
  return (
    <>
      <Hero eyebrow="Templates" title="Practical templates for quotes, invoices, SEO planning, and project scoping." copy="Each template is powered by a working tool, so visitors can create useful output immediately instead of landing on an empty download page." primary={['Open invoice tool', '/free-tools/invoice-generator']} secondary={['Open quote tool', '/free-tools/freelance-quote-generator']} navigate={navigate} />
      <Section>
        <SectionHeader eyebrow="Ready to use" title="Templates that produce real business output." copy="Start from a proven structure, adjust the inputs, and use the result to plan or brief a professional build." />
        <div className="resource-grid">
          {templates.map(([title, copy, href]) => (
            <a className="resource-card" href={href} onClick={(event) => handleLink(event, href, navigate)} key={title}>
              <span>Template</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </a>
          ))}
        </div>
      </Section>
      <LeadCTA />
    </>
  );
}

function categoryTools(slug) {
  return tools.filter((item) => item.categories.includes(slug));
}

function relatedTools(item) {
  return tools.filter((candidate) => candidate.slug !== item.slug && candidate.categories.some((category) => item.categories.includes(category))).slice(0, 3);
}

function relatedBlogPosts(post) {
  const categoryMatches = BLOG_POSTS.filter((candidate) => candidate.slug !== post.slug && candidate.category === post.category);
  const fallback = BLOG_POSTS.filter((candidate) => candidate.slug !== post.slug && !categoryMatches.includes(candidate));
  return [...categoryMatches, ...fallback].slice(0, 3);
}

function introForPost(post) {
  return `If you are a UK small business owner thinking about ${post.keyword}, this guide explains the practical website decisions that matter before you spend time or money. The aim is to help you understand the issue clearly, use the right free tools where they help, and know when a professional website build is the better route.`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value));
}

function labelForInternalLink(href) {
  const named = {
    '/tools': 'Free website tools',
    '/services': 'Web design services',
    '/contact': 'Contact dean-da-dev',
  };
  if (named[href]) return named[href];
  const allTools = [...imageTools, ...tools];
  const match = allTools.find((item) => item.path === href);
  return match ? match.name : labelForPath(href);
}

function money(value) {
  return Math.round(Number(value || 0)).toLocaleString('en-GB');
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
}

function makePassword(length, symbols, numbers) {
  const chars = `ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz${numbers ? '23456789' : ''}${symbols ? '!@#$%^&*+-_?' : ''}`;
  return Array.from(crypto.getRandomValues(new Uint32Array(length))).map((num) => chars[num % chars.length]).join('');
}

function makePalette(hex) {
  const base = parseInt(hex.slice(1), 16);
  const r = base >> 16;
  const g = (base >> 8) & 255;
  const b = base & 255;
  return [-70, -35, 0, 35, 70].map((shift) => rgbToHex(clamp(r + shift), clamp(g + shift), clamp(b + shift)));
}

function clamp(value) {
  return Math.max(0, Math.min(255, value));
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function minify(input, type) {
  if (type === 'html') return input.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
  if (type === 'css') return input.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*([{}:;,])\s*/g, '$1').replace(/;}/g, '}').trim();
  return input.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').replace(/\s+/g, ' ').replace(/\s*([{}();,:=+\-*/<>])\s*/g, '$1').trim();
}

function makeLorem(count, unit) {
  const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua'.split(' ');
  if (unit === 'words') return Array.from({ length: count }, (_, i) => words[i % words.length]).join(' ');
  const sentence = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
  if (unit === 'sentences') return Array.from({ length: count }, () => sentence).join(' ');
  return Array.from({ length: count }, () => `${sentence} Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.`).join('\n\n');
}

function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: 'Dean Da Dev',
    url: SITE_URL,
    description: 'Free developer, SEO, AI, and business tools plus professional UK app, web, AI tool, dashboard, and automation development services.',
  };
}

function localBusinessSchema(areaServed) {
  return {
    '@type': 'ProfessionalService',
    '@id': `${SITE_URL}/#business`,
    name: 'Dean Da Dev',
    url: SITE_URL,
    telephone: PHONE_NUMBER,
    image: `${SITE_URL}/images/logo.png`,
    priceRange: '££',
    address: { '@type': 'PostalAddress', ...BUSINESS_ADDRESS },
    geo: { '@type': 'GeoCoordinates', ...BUSINESS_GEO },
    areaServed: [...new Set(['United Kingdom', ...areaServed])].map((name) => ({ '@type': name === 'United Kingdom' ? 'Country' : 'Place', name })),
  };
}

function geoPageSchema(page) {
  const url = `${SITE_URL}${page.path}`;
  const place = { '@type': page.placeType, name: page.name, ...(page.geo ? { geo: { '@type': 'GeoCoordinates', latitude: page.geo[0], longitude: page.geo[1] } } : {}), ...(page.containedIn ? { containedInPlace: { '@type': 'Place', name: page.containedIn } } : {}) };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(),
      localBusinessSchema(page.areaServed.slice(0, 40)),
      { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: page.title, description: page.description, inLanguage: 'en-GB', isPartOf: { '@id': `${SITE_URL}/#website` }, about: { '@id': `${url}#service` }, speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.geo-answer .section-header p:not(.eyebrow)'] } },
      { '@type': 'Service', '@id': `${url}#service`, url, name: `Web design in ${page.name}`, serviceType: 'Website design and development', description: page.quickAnswer, provider: { '@id': `${SITE_URL}/#business` }, areaServed: place, offers: { '@type': 'Offer', price: '249', priceCurrency: 'GBP', description: 'Launch Website, from' } },
      breadcrumbSchema(page.breadcrumbs),
      faqSchema(page.faqs),
    ],
  };
}

function servicePageSchema(service) {
  const url = `${SITE_URL}${service.path}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(),
      localBusinessSchema(locationAreas.map((area) => area.name)),
      { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: service.title, description: service.description, inLanguage: 'en-GB', isPartOf: { '@id': `${SITE_URL}/#website` }, about: { '@id': `${url}#service` } },
      { '@type': 'Service', '@id': `${url}#service`, url, name: service.label, serviceType: service.label, description: service.description, provider: { '@id': `${SITE_URL}/#business` }, areaServed: { '@type': 'Country', name: 'United Kingdom' } },
      breadcrumbSchema([['Home', '/'], ['Services', '/services'], [service.label, service.path]]),
      faqSchema(service.faqs),
    ],
  };
}

function pricingSchema() {
  const offers = [
    ['Launch Website', '249', 'Professional small-business website development'],
    ['Simple App or Tool', '399', 'Focused calculators, dashboards, workflows and business tools'],
    ['Starter Web App', '699', 'Production-ready custom web app development'],
    ['Business Web App', '999', 'Custom applications with multiple workflows or integrations'],
    ['Advanced App or SaaS', '1499', 'Individually scoped SaaS and advanced application development'],
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(),
      breadcrumbSchema([['Home', '/'], ['Pricing', '/pricing']]),
      {
        '@type': 'Service',
        '@id': `${SITE_URL}/pricing#web-app-development`,
        name: 'Affordable Custom Web App Development',
        serviceType: 'Web Application Development',
        provider: localBusinessSchema(locationAreas.map((area) => area.name)),
        areaServed: { '@type': 'Country', name: 'United Kingdom' },
        description: 'Professional custom websites and web applications with fixed, transparent starting prices for UK small businesses, sole traders and founders. Every package includes 12 months of support and minor updates from launch.',
        offers: offers.map(([name, price, description]) => ({
          '@type': 'Offer', name, price, priceCurrency: 'GBP', url: `${SITE_URL}/pricing`, description: `${description}. Pay in full or over 12 monthly payments. Includes 12 months of support and minor updates from launch.`,
          availability: 'https://schema.org/InStock',
        })),
      },
      faqSchema(PRICING_FAQS),
    ],
  };
}

function softwareSchema(item) {
  return {
    '@type': 'SoftwareApplication',
    name: item.name,
    applicationCategory: `${item.primaryCategory}Application`,
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
    url: `${SITE_URL}${item.path}`,
    description: item.description,
  };
}

function faqSchema(faqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({ '@type': 'Question', name: faq.q, acceptedAnswer: { '@type': 'Answer', text: faq.a } })),
  };
}

function breadcrumbSchema(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, item: `${SITE_URL}${path === '/' ? '/' : path}` })),
  };
}

function collectionSchema(name, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${name} Tools`,
    hasPart: items.map((item) => softwareSchema(item)),
  };
}

function articleSchema(guide) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    author: { '@type': 'Person', name: 'Dean Burt' },
    mainEntityOfPage: `${SITE_URL}${guide.path}`,
  };
}

function blogCollectionSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Web Design Blog | dean-da-dev',
    url: `${SITE_URL}/blog`,
    description: 'Helpful web design tips, website speed advice, SEO guidance, and business website ideas from dean-da-dev.',
    blogPost: BLOG_POSTS.map((post) => ({
      '@type': 'BlogPosting',
      headline: post.title,
      url: `${SITE_URL}${post.path}`,
      description: post.metaDescription,
      datePublished: post.date,
      author: { '@type': 'Person', name: post.author },
    })),
  };
}

function blogPostSchema(post) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbSchema([
        ['Home', '/'],
        ['Blog', '/blog'],
        [post.title, post.path],
      ]),
      {
        '@type': 'Article',
        headline: post.title,
        description: post.metaDescription,
        datePublished: post.date,
        dateModified: post.date,
        author: { '@type': 'Person', name: post.author, description: post.authorBio },
        publisher: { '@type': 'Organization', name: 'dean-da-dev', logo: { '@type': 'ImageObject', url: `${SITE_URL}/images/logo.png` } },
        image: `${SITE_URL}${post.image.src}`,
        mainEntityOfPage: `${SITE_URL}${post.path}`,
        keywords: post.keyword,
      },
      faqSchema(post.faqs.map(([q, a]) => ({ q, a }))),
    ],
  };
}

function metaForBlogPost(post) {
  return {
    title: post.metaTitle,
    description: post.metaDescription,
    path: post.path,
    schema: blogPostSchema(post),
  };
}

function imageToolsHubSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Free Business & Website Tools | dean-da-dev',
    url: `${SITE_URL}/tools`,
    description: 'Free tools to compress images, convert files, check website assets, and improve online presence. No sign-up, no watermark.',
    hasPart: imageTools.map((item) => ({
      '@type': 'SoftwareApplication',
      name: item.name,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
      url: `${SITE_URL}${item.path}`,
      description: item.description,
    })),
  };
}

function metaForImageTool(item) {
  return {
    title: item.title,
    description: item.metaDescription,
    path: item.path,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        breadcrumbSchema([['Home', '/'], ['Tools', '/tools'], [item.name, item.path]]),
        {
          '@type': 'SoftwareApplication',
          name: item.name,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Web',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
          url: `${SITE_URL}${item.path}`,
          description: item.description,
        },
        faqSchema(item.faqs),
      ],
    },
  };
}

// The build-time server render (src/entry-server.jsx) needs the route resolver for page meta.
// eslint-disable-next-line react-refresh/only-export-components
export { resolveRoute };
export default App;
