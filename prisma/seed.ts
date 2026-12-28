import {
  PrismaClient,
  Role,
  GasSaleType,
  MovementType,
  PurchaseStatus,
  TransferStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function daysAgo(days: number, hour = 10): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d;
}

async function main() {
  console.log("Seeding GazManager Pro database...");

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Database already seeded. Skipping.");
    return;
  }

  const passwordHash = await bcrypt.hash("password", 10);

  // 1. Boutiques
  const shopCotonou = await prisma.shop.create({
    data: {
      name: "Boutique Cotonou Centre",
      location: "Cotonou, Quartier Zongo",
      phone: "+229 97 10 20 30",
      isActive: true,
    },
  });

  const shopCalavi = await prisma.shop.create({
    data: {
      name: "Boutique Calavi",
      location: "Abomey-Calavi, Carrefour Kpota",
      phone: "+229 97 11 22 33",
      isActive: true,
    },
  });

  const shopPorto = await prisma.shop.create({
    data: {
      name: "Boutique Porto-Novo",
      location: "Porto-Novo, Place Bayol",
      phone: "+229 97 14 24 34",
      isActive: true,
    },
  });

  // 2. Utilisateurs (3 rôles : SUPER_ADMIN, MANAGER, SUPERVISOR)
  const superAdmin = await prisma.user.create({
    data: {
      name: "Super Administrateur",
      email: "admin@gazmanager.com",
      password: passwordHash,
      role: Role.SUPER_ADMIN,
    },
  });

  const manager = await prisma.user.create({
    data: {
      name: "Koffi Mensah",
      email: "manager@gazmanager.com",
      password: passwordHash,
      role: Role.MANAGER,
      shopId: shopCotonou.id,
    },
  });

  const supervisor = await prisma.user.create({
    data: {
      name: "Ama Sossou",
      email: "superviseur@gazmanager.com",
      password: passwordHash,
      role: Role.SUPERVISOR,
    },
  });

  await prisma.shop.update({
    where: { id: shopCotonou.id },
    data: { managerId: manager.id },
  });

  // 3. Marques de gaz
  const oryx = await prisma.brand.create({ data: { name: "Oryx" } });
  const beninPetro = await prisma.brand.create({ data: { name: "Benin Petro" } });

  // 4. Formats de bouteilles
  const f6 = await prisma.bottleFormat.create({ data: { label: "6 kg", weightKg: 6 } });
  const f12 = await prisma.bottleFormat.create({ data: { label: "12 kg", weightKg: 12 } });
  const f25 = await prisma.bottleFormat.create({ data: { label: "25 kg", weightKg: 25 } });

  // 5. Grilles tarifaires (Recharge vs Nouvelle Bouteille + Prix de revient)
  const grids = [
    { brandId: oryx.id, formatId: f6.id, rechargePrice: 3500, newBottlePrice: 18500, costPrice: 2900 },
    { brandId: oryx.id, formatId: f12.id, rechargePrice: 6500, newBottlePrice: 31500, costPrice: 5400 },
    { brandId: oryx.id, formatId: f25.id, rechargePrice: 13000, newBottlePrice: 58000, costPrice: 11000 },
    { brandId: beninPetro.id, formatId: f6.id, rechargePrice: 3400, newBottlePrice: 18000, costPrice: 2800 },
    { brandId: beninPetro.id, formatId: f12.id, rechargePrice: 6400, newBottlePrice: 31000, costPrice: 5300 },
  ];
  await prisma.priceGrid.createMany({ data: grids });

  // 6. Fournisseurs
  const supOryx = await prisma.supplier.create({
    data: { name: "Oryx Energies Bénin", contact: "+229 21 31 00 00", address: "Zone Industrielle Akpakpa, Cotonou" },
  });
  const supBp = await prisma.supplier.create({
    data: { name: "Benin Petro SA", contact: "+229 21 32 00 00", address: "Boulevard de la Marina, Cotonou" },
  });

  // 7. Stocks de gaz (Pleines, Vides et Seuil d'alerte)
  const stockEntries = [
    { shopId: shopCotonou.id, brandId: oryx.id, formatId: f6.id, fullQuantity: 38, emptyQuantity: 12, alertThreshold: 8 },
    { shopId: shopCotonou.id, brandId: oryx.id, formatId: f12.id, fullQuantity: 24, emptyQuantity: 9, alertThreshold: 6 },
    { shopId: shopCotonou.id, brandId: oryx.id, formatId: f25.id, fullQuantity: 4, emptyQuantity: 3, alertThreshold: 5 },
    { shopId: shopCotonou.id, brandId: beninPetro.id, formatId: f6.id, fullQuantity: 30, emptyQuantity: 10, alertThreshold: 8 },
    { shopId: shopCotonou.id, brandId: beninPetro.id, formatId: f12.id, fullQuantity: 16, emptyQuantity: 6, alertThreshold: 6 },

    { shopId: shopCalavi.id, brandId: oryx.id, formatId: f6.id, fullQuantity: 18, emptyQuantity: 7, alertThreshold: 8 },
    { shopId: shopCalavi.id, brandId: oryx.id, formatId: f12.id, fullQuantity: 3, emptyQuantity: 14, alertThreshold: 6 },
    { shopId: shopCalavi.id, brandId: oryx.id, formatId: f25.id, fullQuantity: 11, emptyQuantity: 2, alertThreshold: 4 },
    { shopId: shopCalavi.id, brandId: beninPetro.id, formatId: f6.id, fullQuantity: 45, emptyQuantity: 15, alertThreshold: 8 },
    { shopId: shopCalavi.id, brandId: beninPetro.id, formatId: f12.id, fullQuantity: 9, emptyQuantity: 5, alertThreshold: 6 },

    { shopId: shopPorto.id, brandId: oryx.id, formatId: f6.id, fullQuantity: 26, emptyQuantity: 8, alertThreshold: 8 },
    { shopId: shopPorto.id, brandId: oryx.id, formatId: f12.id, fullQuantity: 20, emptyQuantity: 6, alertThreshold: 6 },
    { shopId: shopPorto.id, brandId: beninPetro.id, formatId: f6.id, fullQuantity: 5, emptyQuantity: 11, alertThreshold: 8 },
    { shopId: shopPorto.id, brandId: beninPetro.id, formatId: f12.id, fullQuantity: 22, emptyQuantity: 4, alertThreshold: 6 },
  ];
  await prisma.gasStock.createMany({ data: stockEntries });

  // 8. Catalogue d'accessoires (incluant vos 8 produits)
  const accessories = await Promise.all([
    prisma.accessory.create({ data: { name: "Détendeur", category: "Régulation", price: 3500, costPrice: 2700, stockQuantity: 35, alertThreshold: 8 } }),
    prisma.accessory.create({ data: { name: "Brûleur Orgaz", category: "Brûleur", price: 2500, costPrice: 1900, stockQuantity: 28, alertThreshold: 6 } }),
    prisma.accessory.create({ data: { name: "Raccord et pince (1,5 m)", category: "Raccordement", price: 3500, costPrice: 2600, stockQuantity: 24, alertThreshold: 5 } }),
    prisma.accessory.create({ data: { name: "Raccord simple (1 m)", category: "Raccordement", price: 2300, costPrice: 1700, stockQuantity: 30, alertThreshold: 6 } }),
    prisma.accessory.create({ data: { name: "Réchaud (03 foyers)", category: "Cuisson", price: 5500, costPrice: 4300, stockQuantity: 14, alertThreshold: 4 } }),
    prisma.accessory.create({ data: { name: "Brûleur Oryx", category: "Brûleur", price: 5000, costPrice: 3900, stockQuantity: 18, alertThreshold: 5 } }),
    prisma.accessory.create({ data: { name: "Support", category: "Accessoire", price: 5000, costPrice: 3800, stockQuantity: 16, alertThreshold: 4 } }),
    prisma.accessory.create({ data: { name: "Pince (unité)", category: "Raccordement", price: 200, costPrice: 120, stockQuantity: 85, alertThreshold: 15 } }),
  ]);

  // 9. Ventes de gaz sur les 7 derniers jours
  const gasSalesSeed = [
    { shopId: shopCotonou.id, brandId: oryx.id, formatId: f12.id, saleType: GasSaleType.RECHARGE, qty: 4, unit: 6500, cost: 5400, day: 6 },
    { shopId: shopCalavi.id, brandId: beninPetro.id, formatId: f6.id, saleType: GasSaleType.RECHARGE, qty: 6, unit: 3400, cost: 2800, day: 5 },
    { shopId: shopPorto.id, brandId: oryx.id, formatId: f12.id, saleType: GasSaleType.NEW_BOTTLE, qty: 1, unit: 31500, cost: 26000, day: 4 },
    { shopId: shopCotonou.id, brandId: oryx.id, formatId: f6.id, saleType: GasSaleType.RECHARGE, qty: 7, unit: 3500, cost: 2900, day: 3 },
    { shopId: shopCalavi.id, brandId: beninPetro.id, formatId: f12.id, saleType: GasSaleType.RECHARGE, qty: 5, unit: 6400, cost: 5300, day: 2 },
    { shopId: shopCotonou.id, brandId: oryx.id, formatId: f12.id, saleType: GasSaleType.RECHARGE, qty: 6, unit: 6500, cost: 5400, day: 1 },
    { shopId: shopCotonou.id, brandId: oryx.id, formatId: f12.id, saleType: GasSaleType.RECHARGE, qty: 3, unit: 6500, cost: 5400, day: 0 },
    { shopId: shopCalavi.id, brandId: beninPetro.id, formatId: f6.id, saleType: GasSaleType.RECHARGE, qty: 5, unit: 3400, cost: 2800, day: 0 },
    { shopId: shopPorto.id, brandId: oryx.id, formatId: f6.id, saleType: GasSaleType.NEW_BOTTLE, qty: 1, unit: 18500, cost: 15000, day: 0 },
  ];

  let receiptIdx = 1001;
  for (const s of gasSalesSeed) {
    const created = await prisma.gasSale.create({
      data: {
        receiptNumber: `GAZ-2026-${receiptIdx++}`,
        shopId: s.shopId,
        brandId: s.brandId,
        formatId: s.formatId,
        userId: manager.id,
        saleType: s.saleType,
        quantity: s.qty,
        unitPrice: s.unit,
        totalPrice: s.unit * s.qty,
        profit: (s.unit - s.cost) * s.qty,
        customerName: "Client comptoir",
        createdAt: daysAgo(s.day, 11),
      },
    });

    await prisma.stockMovement.create({
      data: {
        shopId: s.shopId,
        brandId: s.brandId,
        formatId: s.formatId,
        userId: manager.id,
        type: MovementType.OUT,
        fullDelta: -s.qty,
        emptyDelta: s.saleType === GasSaleType.RECHARGE ? s.qty : 0,
        reason: `Vente ${s.saleType === GasSaleType.RECHARGE ? "recharge" : "nouvelle bouteille"} (${created.receiptNumber})`,
        referenceType: "GAS_SALE",
        referenceId: created.id,
        createdAt: daysAgo(s.day, 11),
      },
    });
  }

  // 10. Ventes d'accessoires
  await prisma.accessorySale.createMany({
    data: [
      {
        receiptNumber: "ACC-2026-2001",
        shopId: shopCotonou.id,
        accessoryId: accessories[0].id, // Détendeur
        userId: manager.id,
        quantity: 2,
        unitPrice: 3500,
        totalPrice: 7000,
        profit: 1600,
        customerName: "M. Adjovi",
        createdAt: daysAgo(0, 10),
      },
      {
        receiptNumber: "ACC-2026-2002",
        shopId: shopCalavi.id,
        accessoryId: accessories[4].id, // Réchaud 3 foyers
        userId: manager.id,
        quantity: 1,
        unitPrice: 5500,
        totalPrice: 5500,
        profit: 1200,
        customerName: "Mme Dossou",
        createdAt: daysAgo(0, 12),
      },
    ],
  });

  // 11. Approvisionnements (Achats fournisseurs)
  await prisma.purchase.createMany({
    data: [
      {
        supplierId: supOryx.id,
        shopId: shopCotonou.id,
        brandId: oryx.id,
        formatId: f12.id,
        userId: manager.id,
        quantity: 40,
        unitCost: 5400,
        totalCost: 216000,
        status: PurchaseStatus.RECEIVED,
        deliveryDate: daysAgo(2),
      },
      {
        supplierId: supBp.id,
        shopId: shopCalavi.id,
        brandId: beninPetro.id,
        formatId: f6.id,
        userId: manager.id,
        quantity: 35,
        unitCost: 2800,
        totalCost: 98000,
        status: PurchaseStatus.ORDERED,
        deliveryDate: daysAgo(-1),
      },
    ],
  });

  // 12. Dépenses opérationnelles
  await prisma.expense.createMany({
    data: [
      {
        shopId: shopCotonou.id,
        userId: manager.id,
        category: "Transport & Livraison",
        description: "Carburant tricycle de livraison",
        amount: 6500,
        expenseDate: daysAgo(0, 9),
      },
      {
        shopId: shopCalavi.id,
        userId: manager.id,
        category: "Électricité & Eau",
        description: "Recharge compteur prépayé SBEE",
        amount: 10000,
        expenseDate: daysAgo(0, 8),
      },
      {
        shopId: shopPorto.id,
        userId: manager.id,
        category: "Entretien",
        description: "Nettoyage dépôt et balance",
        amount: 4000,
        expenseDate: daysAgo(1, 14),
      },
    ],
  });

  // 13. Audits physiques (saisis par le Superviseur)
  await prisma.physicalAudit.createMany({
    data: [
      {
        shopId: shopCotonou.id,
        brandId: oryx.id,
        formatId: f12.id,
        userId: supervisor.id,
        theoreticalFull: 24,
        theoreticalEmpty: 9,
        physicalFull: 24,
        physicalEmpty: 9,
        fullDiscrepancy: 0,
        emptyDiscrepancy: 0,
        notes: "Inventaire conforme au stock théorique.",
        createdAt: daysAgo(1, 16),
      },
      {
        shopId: shopCalavi.id,
        brandId: oryx.id,
        formatId: f12.id,
        userId: supervisor.id,
        theoreticalFull: 3,
        theoreticalEmpty: 14,
        physicalFull: 2,
        physicalEmpty: 15,
        fullDiscrepancy: -1,
        emptyDiscrepancy: 1,
        notes: "1 bouteille pleine manquante, 1 vide supplémentaire constatée.",
        createdAt: daysAgo(0, 14),
      },
    ],
  });

  // 14. Transfert inter-boutiques
  await prisma.transfer.create({
    data: {
      brandId: oryx.id,
      formatId: f12.id,
      fromShopId: shopCotonou.id,
      toShopId: shopCalavi.id,
      quantity: 8,
      status: TransferStatus.PENDING,
    },
  });

  // 15. Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: superAdmin.id,
        title: "Nouvel audit physique enregistré",
        message: "Ama Sossou a audité Boutique Calavi (Oryx 12 kg) : écart pleines -1, vides +1.",
        type: "warning",
      },
      {
        userId: superAdmin.id,
        title: "Alerte de stock critique",
        message: "Boutique Calavi : Oryx 12 kg a atteint 3 bouteilles pleines (seuil : 6).",
        type: "danger",
      },
    ],
  });

  console.log("Seed GazManager Pro completed!");
  console.log("Comptes démo (mot de passe : password) :");
  console.log("  Super Admin : admin@gazmanager.com");
  console.log("  Manager     : manager@gazmanager.com");
  console.log("  Superviseur : superviseur@gazmanager.com");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
