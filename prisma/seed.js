import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { backfillEmbeddings } from './embed.js';

const prisma = new PrismaClient();

const SEED_STUDENTS = [
  {
    email: 'seed-01@seed.buildemics.invalid',
    slug: 'ananya-rao',
    researcher: true,
    name: 'Ananya Rao',
    school: 'Horizon Science High',
    grade: 'Grade 12',
    headline: 'Building satellite methane trackers and urban heat models',
    bio: 'Ananya Rao studies how remote sensing data can pinpoint micro-climate hotspots in dense cities. Working alongside a PhD mentor, she calibrated open-source satellite imagery against ground weather sensors across three districts.',
    skills: ['Python', 'GIS', 'TensorFlow', 'Pandas', 'Remote Sensing', 'Data Visualization'],
    subjects: ['Climate science', 'Machine learning'],
    projects: [
      {
        title: 'Urban Canopy Heat Mapper',
        description: 'Completed a research study with a PhD mentor combining thermal imagery and street-tree data to predict summer heat islands.',
        url: 'https://example.com/urban-heat-mapper',
      },
      {
        title: 'Methane Plume Alert CLI',
        description: 'Automated pipeline that flags anomalous emissions in regional telemetry datasets.',
      },
    ],
    links: [{ label: 'Project Notes', url: 'https://example.com/ananya-notes' }],
    contactEmail: 'ananya.rao@example.com',
    hideSchool: false,
    hideEmail: false,
  },
  {
    email: 'seed-02@seed.buildemics.invalid',
    slug: 'mateo-silva',
    researcher: true,
    name: 'Mateo Silva',
    school: 'Northbridge Prep',
    grade: 'Grade 11',
    headline: 'Exploring EEG signal decoding and low-cost assistive robotics',
    bio: 'Mateo Silva investigates lightweight neural signal classifiers that can run on embedded microcontrollers. Under the guidance of a PhD mentor, he benchmarked motor-imagery filters for two-axis robotic grippers.',
    skills: ['C++', 'Python', 'Signal Processing', 'Arduino', 'PyTorch', 'PCB Design'],
    subjects: ['Neuroscience', 'Robotics'],
    projects: [
      {
        title: 'OpenEEG Gripper Benchmark',
        description: 'Research project completed with a PhD mentor evaluating bandpass filter pipelines for low-noise gesture classification.',
        url: 'https://example.com/openeeg-gripper',
      },
      {
        title: '3D-Printed Wrist Orthosis',
        description: 'Modular cable-driven brace tuned for lightweight classroom prototyping.',
      },
    ],
    links: [{ label: 'Lab Log', url: 'https://example.com/mateo-lab' }],
    contactEmail: '',
    hideSchool: false,
    hideEmail: true,
  },
  {
    email: 'seed-03@seed.buildemics.invalid',
    slug: 'priya-nair',
    researcher: true,
    name: 'Priya Nair',
    school: 'Cedar Valley Academy',
    grade: 'Grade 12',
    headline: 'Designing enzyme stability predictors and open bio-assays',
    bio: 'Priya Nair applies sequence embeddings to estimate thermal resilience in plastic-degrading enzymes. In collaboration with a PhD mentor, she documented reproducible wet-lab protocols for high school biology teams.',
    skills: ['Python', 'Bioinformatics', 'R', 'Molecular Docking', 'Lab Protocols', 'SQL'],
    subjects: ['Biotechnology', 'Machine learning'],
    projects: [
      {
        title: 'PETase Variant Explorer',
        description: 'Research project with a PhD mentor comparing sequence mutation scores against published enzyme thermostability benchmarks.',
        url: 'https://example.com/petase-explorer',
      },
      {
        title: 'Open Bio-Assay Checklist',
        description: 'Step-by-step safety and reagent tracking sheet for student-run microbiology benches.',
      },
    ],
    links: [{ label: 'Research Summary', url: 'https://example.com/priya-research' }],
    contactEmail: 'priya.nair@example.com',
    hideSchool: false,
    hideEmail: false,
  },
  {
    email: 'seed-04@seed.buildemics.invalid',
    slug: 'kenji-takahashi',
    researcher: false,
    name: 'Kenji Takahashi',
    school: 'Pacific Ridge School',
    grade: 'Grade 10',
    headline: 'Simulating autonomous rover pathing on uneven terrain',
    bio: 'Kenji Takahashi builds small-scale rovers and writes simulation environments to test obstacle avoidance algorithms. He enjoys pairing CAD mechanical assemblies with clean telemetry dashboards.',
    skills: ['ROS', 'Python', 'CAD', 'Raspberry Pi', 'JavaScript', 'Control Systems'],
    subjects: ['Robotics'],
    projects: [
      {
        title: 'Rocker-Bogie Mini Rover',
        description: 'Six-wheel aluminum chassis with stereo depth tracking for classroom obstacle courses.',
        url: 'https://example.com/mini-rover',
      },
    ],
    links: [],
    contactEmail: '',
    hideSchool: true,
    hideEmail: true,
  },
  {
    email: 'seed-05@seed.buildemics.invalid',
    slug: 'rohan-deshmukh',
    researcher: false,
    name: 'Rohan Deshmukh',
    school: 'Crescent Public School',
    grade: 'Grade 11',
    headline: 'Analyzing local transit pricing and micro-loan default trends',
    bio: 'Rohan Deshmukh uses statistical modeling to study how transit subsidies affect student commute choices. He builds interactive charts that make municipal budget datasets easier for classmates to inspect.',
    skills: ['R', 'Python', 'Econometrics', 'Excel', 'D3.js', 'SQL'],
    subjects: ['Economics'],
    projects: [
      {
        title: 'Commute Cost Atlas',
        description: 'Interactive breakdown of bus pass pricing versus travel time across sample neighborhood zones.',
        url: 'https://example.com/commute-atlas',
      },
      {
        title: 'Savings Club Ledger',
        description: 'Simple spreadsheet simulation exploring interest compounding for student financial literacy workshops.',
      },
    ],
    links: [{ label: 'Notes', url: 'https://example.com/rohan-econ' }],
    contactEmail: '',
    hideSchool: false,
    hideEmail: true,
  },
  {
    email: 'seed-06@seed.buildemics.invalid',
    slug: 'amara-okafor',
    researcher: false,
    name: 'Amara Okafor',
    school: 'Meadowbrook High',
    grade: 'Grade 12',
    headline: 'Mapping community clinic access and clean-water indicators',
    bio: 'Amara Okafor investigates how distance and transit frequency shape preventive clinic visits in growing towns. She pairs public health surveys with lightweight web tools built for community organizers.',
    skills: ['JavaScript', 'QGIS', 'Epidemiology', 'React', 'Python', 'Survey Design'],
    subjects: ['Public health', 'Economics'],
    projects: [
      {
        title: 'Clinic Travel Time Estimator',
        description: 'Web map estimating walking and bus travel radii around fictional regional health centers.',
        url: 'https://example.com/clinic-estimator',
      },
    ],
    links: [],
    contactEmail: 'amara.okafor@example.com',
    hideSchool: false,
    hideEmail: false,
  },
  {
    email: 'seed-07@seed.buildemics.invalid',
    slug: 'diya-kulkarni',
    researcher: false,
    name: 'Diya Kulkarni',
    school: 'Silverline International',
    grade: 'Grade 9',
    headline: 'Hunting exoplanet transit dips in open telescope light curves',
    bio: 'Diya Kulkarni started writing Python notebooks to clean noisy photometric brightness curves from public space telescope archives. She also runs a weekly stargazing club that teaches CCD calibration basics.',
    skills: ['Python', 'Astropy', 'NumPy', 'Matplotlib', 'Data Cleaning'],
    subjects: ['Astronomy'],
    projects: [
      {
        title: 'Transit Dip Finder',
        description: 'Notebook pipeline that detrends stellar light curves and highlights periodic brightness drops.',
        url: 'https://example.com/transit-finder',
      },
    ],
    links: [],
    contactEmail: '',
    hideSchool: false,
    hideEmail: true,
  },
  {
    email: 'seed-08@seed.buildemics.invalid',
    slug: 'lucas-meyer',
    researcher: false,
    name: 'Lucas Meyer',
    school: 'Alpine Technical High',
    grade: 'Grade 11',
    headline: 'Prototyping passive solar coolers and modular mycelium packaging',
    bio: 'Lucas Meyer experiments with biodegradable packaging materials and low-energy architectural shading. He documents material compression tests so other student makers can reproduce low-waste builds.',
    skills: ['CAD', '3D Printing', 'Thermal Modeling', 'Figma', 'Prototyping', 'Materials Testing'],
    subjects: ['Sustainable design', 'Climate science'],
    projects: [
      {
        title: 'Evaporative Clay Cooler',
        description: 'Zero-electricity double-wall vessel evaluated over 14-day indoor temperature logs.',
      },
      {
        title: 'Mycelium Brick Mold',
        description: 'Reusable interlocking formwork for growing lightweight acoustic tiles.',
        url: 'https://example.com/mycelium-mold',
      },
    ],
    links: [{ label: 'Portfolio', url: 'https://example.com/lucas-design' }],
    contactEmail: '',
    hideSchool: true,
    hideEmail: true,
  },
  {
    email: 'seed-09@seed.buildemics.invalid',
    slug: 'kavya-menon',
    researcher: false,
    name: 'Kavya Menon',
    school: 'Banyan Tree Academy',
    grade: 'Grade 10',
    headline: 'Building phonetic corpora and flashcard tools for regional languages',
    bio: 'Kavya Menon collects parallel sentence pairs and builds spaced-repetition study tools for under-resourced South Asian languages. She is interested in how morphological analyzers can support language preservation.',
    skills: ['Python', 'NLP', 'TypeScript', 'SQLite', 'Phonetics', 'React'],
    subjects: ['Linguistics', 'Machine learning'],
    projects: [
      {
        title: 'Malayalam Verb Conjugator',
        description: 'Rule-based morphological parser generating tense forms with audio-ready phonetic transcriptions.',
        url: 'https://example.com/verb-conjugator',
      },
    ],
    links: [],
    contactEmail: 'kavya.menon@example.com',
    hideSchool: false,
    hideEmail: false,
  },
  {
    email: 'seed-10@seed.buildemics.invalid',
    slug: 'sofia-fernandez',
    researcher: false,
    name: 'Sofia Fernandez',
    school: 'Solstice Charter School',
    grade: 'Grade 12',
    headline: 'Tracking coastal algae blooms and low-cost water turbidity sensors',
    bio: 'Sofia Fernandez combines waterproof microcontroller probes with community science reporting forms. Her work focuses on giving school ecology clubs affordable ways to monitor pond oxygen and clarity.',
    skills: ['Arduino', 'Python', 'Water Chemistry', 'HTML/CSS', 'Soldering'],
    subjects: ['Climate science', 'Public health'],
    projects: [
      {
        title: 'Optical Turbidity Buoy',
        description: 'Solar-charged sensor buoy calibrated against standard NTU clarity solutions.',
        url: 'https://example.com/turbidity-buoy',
      },
      {
        title: 'Pond Watch Field Guide',
        description: 'Printable sampling sheet for student watershed workshops.',
      },
    ],
    links: [],
    contactEmail: '',
    hideSchool: false,
    hideEmail: true,
  },
];

async function upsertAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (!adminEmail || !adminPassword) {
    console.log('Skipping admin creation: ADMIN_EMAIL or ADMIN_PASSWORD is not set.');
    return;
  }

  if (process.env.NODE_ENV === 'production' && adminPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters in production.');
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash,
      isAdmin: true,
      profile: {
        upsert: {
          create: { name: 'Directory Admin', consent: false, published: false },
          update: { consent: false, published: false },
        },
      },
    },
    create: {
      email: adminEmail,
      passwordHash,
      isAdmin: true,
      profile: {
        create: {
          name: 'Directory Admin',
          consent: false,
          published: false,
        },
      },
    },
  });

  console.log(`Admin user upserted for ${adminEmail}.`);
}

async function seedStudents() {
  for (const s of SEED_STUDENTS) {
    const randomSecret = crypto.randomBytes(32).toString('hex');
    const passwordHash = await bcrypt.hash(randomSecret, 10);

    const profileData = {
      slug: s.slug,
      consent: true,
      published: true,
      researcher: s.researcher,
      name: s.name,
      school: s.school,
      grade: s.grade,
      headline: s.headline,
      bio: s.bio,
      skills: s.skills,
      subjects: s.subjects,
      projects: s.projects,
      links: s.links,
      contactEmail: s.contactEmail,
      hideSchool: s.hideSchool,
      hideEmail: s.hideEmail,
    };

    await prisma.user.upsert({
      where: { email: s.email },
      update: {
        passwordHash,
        isAdmin: false,
        profile: {
          upsert: {
            create: profileData,
            update: profileData,
          },
        },
      },
      create: {
        email: s.email,
        passwordHash,
        isAdmin: false,
        profile: {
          create: profileData,
        },
      },
    });
  }

  console.log(`Upserted ${SEED_STUDENTS.length} fictional seed student profiles.`);
}

async function main() {
  await upsertAdmin();
  await seedStudents();
  await backfillEmbeddings();
  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
