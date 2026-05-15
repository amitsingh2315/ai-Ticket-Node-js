// =============================================================
// prisma/seed.js — Database Seed Script
// Replaces: backend/seed_data.py
//
// Run with: node src/prisma/seed.js
// Or add to package.json scripts: "seed": "node src/prisma/seed.js"
// =============================================================

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

// ─── Seed Employees ────────────────────────────────────────────
// Same data as seed_data.py SEED_EMPLOYEES

const SEED_EMPLOYEES = [
  // Engineering
  { name: 'Alice Chen',    email: 'alice.chen@company.com',    department: 'Engineering', role: 'Senior Backend Engineer',  skillTags: 'bug,db,server,api,python',              avgResolutionTime: 3.5, currentTicketLoad: 2, availability: 'Available' },
  { name: 'Bob Martinez',  email: 'bob.martinez@company.com',  department: 'Engineering', role: 'Full Stack Developer',      skillTags: 'bug,feature,frontend,react',             avgResolutionTime: 4.0, currentTicketLoad: 1, availability: 'Available' },
  { name: 'Charlie Park',  email: 'charlie.park@company.com',  department: 'Engineering', role: 'Database Engineer',         skillTags: 'db,server,sql,performance',              avgResolutionTime: 2.5, currentTicketLoad: 3, availability: 'Busy'      },
  // DevOps
  { name: 'Diana Singh',   email: 'diana.singh@company.com',   department: 'DevOps',      role: 'DevOps Engineer',           skillTags: 'server,deployment,infrastructure,monitoring', avgResolutionTime: 1.5, currentTicketLoad: 1, availability: 'Available' },
  { name: 'Ethan Wu',      email: 'ethan.wu@company.com',      department: 'DevOps',      role: 'SRE',                       skillTags: 'server,outage,kubernetes,cloud',         avgResolutionTime: 2.0, currentTicketLoad: 0, availability: 'Available' },
  // IT
  { name: "Fiona O'Brien", email: 'fiona.obrien@company.com',  department: 'IT',          role: 'IT Support Lead',           skillTags: 'access,permission,password,hardware',    avgResolutionTime: 1.0, currentTicketLoad: 2, availability: 'Available' },
  { name: 'George Lee',    email: 'george.lee@company.com',    department: 'IT',          role: 'System Administrator',      skillTags: 'access,server,network,security',         avgResolutionTime: 2.0, currentTicketLoad: 0, availability: 'Available' },
  // HR
  { name: 'Hannah Kim',    email: 'hannah.kim@company.com',    department: 'HR',          role: 'HR Manager',                skillTags: 'hr,leave,policy,benefits,onboarding',   avgResolutionTime: 4.0, currentTicketLoad: 1, availability: 'Available' },
  { name: 'Ian Patel',     email: 'ian.patel@company.com',     department: 'HR',          role: 'HR Coordinator',            skillTags: 'hr,leave,payroll,recruitment',           avgResolutionTime: 3.0, currentTicketLoad: 0, availability: 'On_Leave'  },
  // Finance
  { name: 'Julia Wang',    email: 'julia.wang@company.com',    department: 'Finance',     role: 'Finance Analyst',           skillTags: 'billing,payroll,reimbursement,invoicing', avgResolutionTime: 5.0, currentTicketLoad: 1, availability: 'Available' },
  { name: 'Kevin Brown',   email: 'kevin.brown@company.com',   department: 'Finance',     role: 'Accounts Manager',          skillTags: 'billing,payment,accounting,tax',         avgResolutionTime: 6.0, currentTicketLoad: 0, availability: 'Available' },
  // Product
  { name: 'Laura Davis',   email: 'laura.davis@company.com',   department: 'Product',     role: 'Product Manager',           skillTags: 'feature,bug,roadmap,ux',                avgResolutionTime: 8.0, currentTicketLoad: 2, availability: 'Busy'      },
  { name: 'Mike Johnson',  email: 'mike.johnson@company.com',  department: 'Product',     role: 'UX Designer',               skillTags: 'feature,ui,design,accessibility',        avgResolutionTime: 6.0, currentTicketLoad: 0, availability: 'Available' },
  // Legal
  { name: 'Nancy Taylor',  email: 'nancy.taylor@company.com',  department: 'Legal',       role: 'Legal Counsel',             skillTags: 'compliance,legal,contract,privacy',     avgResolutionTime: 12.0, currentTicketLoad: 0, availability: 'Available' },
  // Marketing
  { name: 'Oscar Rivera',  email: 'oscar.rivera@company.com',  department: 'Marketing',   role: 'Marketing Manager',         skillTags: 'marketing,campaign,social,content',      avgResolutionTime: 10.0, currentTicketLoad: 1, availability: 'Available' },
];

// ─── Seed Users (NEW — for JWT auth) ──────────────────────────
const SEED_USERS = [
  { name: 'Admin User',    email: 'admin@company.com', password: 'admin123', role: 'admin' },
  { name: 'Regular User',  email: 'user@company.com',  password: 'user123',  role: 'user'  },
  { name: 'John Doe',      email: 'john.doe@company.com', password: 'user123', role: 'user' },
];

async function main() {
  console.log('🌱 Starting database seed...');

  // ── Seed Users ────────────────────────────────────────────────
  for (const userData of SEED_USERS) {
    const existing = await prisma.user.findUnique({ where: { email: userData.email } });
    if (!existing) {
      const passwordHash = await bcrypt.hash(userData.password, 10);
      await prisma.user.create({
        data: { name: userData.name, email: userData.email, passwordHash, role: userData.role },
      });
      console.log(`  ✓ User created: ${userData.email} (${userData.role})`);
    } else {
      console.log(`  → User already exists: ${userData.email}`);
    }
  }

  // ── Seed Employees ────────────────────────────────────────────
  const empCount = await prisma.employee.count();
  if (empCount === 0) {
    await prisma.employee.createMany({ data: SEED_EMPLOYEES });
    console.log(`  ✓ Created ${SEED_EMPLOYEES.length} employees`);
  } else {
    console.log(`  → Employees already seeded (${empCount} records)`);
  }

  console.log('\n✅ Seed complete!');
  console.log('   Admin login: admin@company.com / admin123');
  console.log('   User login:  user@company.com  / user123\n');
}

main()
  .catch((e) => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
