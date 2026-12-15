// PUBLIC HOMEPAGE COPY: DRAFT FOR MNS TO APPROVE BEFORE LAUNCH.
//
// Drafted from what ipNX Nigeria publishes on https://ipnxnigeria.ng/products-services/
// and the MNS Knowledge Hub planning documents. Nothing here is a claim about clients,
// results or uptime. Edit this one file to change the words on the public homepage.

export const utilityLabel = "Managed Network Services";

export const hero = {
  headline: "Managed networks that keep your business connected",
  intro:
    "ipNX Managed Network Services designs, runs and supports business connectivity across Nigeria, so your sites stay online and your teams stay productive.",
  buttonLabel: "Contact us",
  buttonHref: "#contact",
  image: {
    src: "/images/hero-network.webp",
    alt: "Abstract fibre-optic network lines on a light background",
    width: 1200,
    height: 800,
  },
};

export const whyMns = {
  title: "Why MNS",
  items: [
    {
      title: "Since 2003",
      description:
        "More than two decades of building and running networks in Nigeria.",
    },
    {
      title: "Lagos, Abuja and Port Harcourt",
      description:
        "Services delivered in the cities where our customers work.",
    },
    {
      title: "24/7 monitoring",
      description:
        "Our network operations centre watches your network around the clock.",
    },
    {
      title: "One accountable partner",
      description:
        "Design, installation, monitoring and support from a single team.",
    },
  ],
};

export const productsSection = {
  title: "Products and services",
};

export const products = [
  {
    title: "Wide Area Network",
    description:
      "Managed connectivity that links your offices, branches and data centres: Enterprise VPN, GigaNET, MetroLAN and Data Centre Interconnect.",
    image: {
      src: "/images/product-wan.webp",
      alt: "Abstract connected network nodes across a grid",
      width: 800,
      height: 400,
    },
  },
  {
    title: "Corporate Internet",
    description:
      "Dedicated, high-speed fibre internet for offices and multi-site businesses, including Dedicated Internet Access and ipNX Vantage.",
    image: {
      src: "/images/product-internet.webp",
      alt: "Abstract converging fibre-optic light lines",
      width: 800,
      height: 400,
    },
  },
  {
    title: "Managed Wi-Fi and Voice",
    description:
      "Managed wireless networks for your premises, and enterprise telephony that connects your branches.",
    image: {
      src: "/images/product-wifi-voice.webp",
      alt: "Abstract concentric wireless signal rings",
      width: 800,
      height: 400,
    },
  },
];

export const howWeWork = {
  title: "How we work",
  steps: [
    {
      number: "1",
      title: "Design",
      description:
        "We assess your sites and design a network that fits your needs.",
    },
    {
      number: "2",
      title: "Deploy",
      description:
        "Our field teams install and test the connections and equipment.",
    },
    {
      number: "3",
      title: "Operate",
      description:
        "Our network operations centre monitors and manages your services.",
    },
    {
      number: "4",
      title: "Improve",
      description:
        "We review performance with you and fix problems at the source.",
    },
  ],
};

export const whoWeServe = {
  title: "Who we serve",
  intro: "Organisations that rely on always-on connectivity.",
  tags: [
    "Financial services",
    "Government",
    "Media",
    "Professional services",
    "Multinational companies",
  ],
};

// Publish only after MNS and the client approve.
export const caseStudies = {
  sectionTitle: "Case studies",
  title: "Abia State: internet, wide area network and managed network services",
  text: "ipNX received the Connectivity and Last Mile Access Award at the Nigeria eGovernment Summit and Excellence Awards, and the state governor praised the infrastructure delivered under the project.",
};

// Public contact details taken from the ipNX enterprise pages. Confirm these are the
// right ones for the MNS team before launch.
export const contact = {
  title: "Contact MNS",
  email: "mnscare@ipnxnigeria.net",
  phone: "+234 704 436 0286",
  address: "4, Balarabe Musa Crescent, Victoria Island, Lagos",
  labels: {
    email: "Email",
    phone: "Phone",
    address: "Address",
  },
};

export const nav = [
  {
    label: "About",
    href: "#about",
    items: [
      { label: "About MNS", href: "#about" },
      { label: "About ipNX", href: "https://ipnxnigeria.ng/our-company/" },
    ],
  },
  {
    label: "Products and services",
    href: "#products",
    items: products.map((p) => ({ label: p.title, href: "#products" })),
  },
  {
    label: "Case studies",
    href: "#case-studies",
    items: [{ label: "Case studies", href: "#case-studies" }],
  },
  { label: "Contact", href: "#contact" },
] as const;

export const staffDepartmentMap = {
  ariaLabel: "Department delivery network map",
  viewMap: "Map view",
  viewList: "List view",
  viewToggleAriaLabel: "Switch departments view",
  stages: {
    design: "Design",
    plan: "Plan",
    deploy: "Deploy",
    operate: "Operate",
    improve: "Improve",
    oversight: "Oversight",
  },
  latestHeading: "Latest document",
  emptyNode: "Dark link. Add the first document to light this node up.",
  openInDocuments: "Open in Documents",
  legend: [
    "Bright node = has documents",
    "Dashed node = nothing yet",
    "Moving dashes = delivery flow",
    "Size = number of documents",
  ],
} as const;

export const staffDashboard = {
  greetings: {
    morning: "Good morning",
    afternoon: "Good afternoon",
    evening: "Good evening",
  },
  organisationLabel: "Organisation",
  departmentLabel: "Department",
  fallbackValue: "-",
  aria: {
    metricsSection: "Staff dashboard metrics",
    publishedProgress: "Published resource materials",
  },
  tiles: {
    viewAction: "View",
    unavailable: "Temporarily unavailable",
    documents: {
      label: "Documents",
      contextSingular: "{n} document in the library",
      contextPlural: "{n} documents in the library",
    },
    updated: {
      label: "Updated",
      contextActive: "{n} updated this week",
      contextZero: "Quiet week so far",
    },
    reviewsDue: {
      label: "Reviews due",
      contextDue: "{n} due in the next 30 days",
      contextClear: "All reviews up to date",
    },
    published: {
      label: "Published",
      ratio: "{x} of {y}",
      context: "{x} of {y} materials are live",
    },
  },
  departments: {
    title: "Departments",
    documentSingular: "document",
    documentPlural: "documents",
    empty: "No departments yet.",
    unavailable: "Departments are temporarily unavailable.",
    map: staffDepartmentMap,
  },
  recentlyUpdated: {
    title: "Recently updated",
    untitledDocument: "Untitled document",
    empty: "No documents yet.",
    unavailable: "Recent updates are temporarily unavailable.",
  },
} as const;

export const signInContent = {
  backToHomepage: "Back to homepage",
  brandEyebrow: "ipNX · Managed Network Services",
  tagline: "Your network knowledge, one secure link away.",
  status: {
    waiting: "Link status: waiting",
    codeSent: "Link status: code sent",
    established: "Link status: up, encrypted",
  },
  heading: "Sign in",
  emailIntro: "Use the account you were given.",
  emailPlaceholder: "Email",
  emailLabel: "Email address",
  emailHint: "We will email you a verification code.",
  continueButton: "Continue",
  codeIntro:
    "If this email has an account, we have sent a code to it. Enter the code below.",
  codeGroupLabel: "Eight-digit verification code",
  codeDigitLabel: "Digit {n} of 8",
  signInButton: "Sign in",
  pendingButton: "Please wait…",
  resendCode: "Resend code",
  resendCountdown: "Resend code ({s}s)",
  differentEmail: "Use a different email",
  successMessage: "Secure link established. Opening your Hub…",
  errorMessage: "We could not sign you in.",
  needAccess: "Need access? Contact [MNS contact].",
  networkAriaLabel: "Managed network connection diagram",
} as const;
