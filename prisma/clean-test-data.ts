import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Nettoyage des données de test en cours...");

  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.physicalAudit.deleteMany(),
    prisma.stockMovement.deleteMany(),
    prisma.gasSale.deleteMany(),
    prisma.accessorySale.deleteMany(),
    prisma.purchase.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.transfer.deleteMany(),
    prisma.gasStock.deleteMany(),
    prisma.accessory.updateMany({ data: { stockQuantity: 0 } }),
    prisma.shop.updateMany({ data: { managerId: null } }),
    prisma.user.deleteMany({
      where: {
        email: {
          in: ["manager@gazmanager.com", "superviseur@gazmanager.com"],
        },
      },
    }),
  ]);

  console.log("Nettoyage terminé ! Base prête pour la production.");
  console.log("Conservé : compte Super Admin (admin@gazmanager.com), boutiques, marques, formats, grilles tarifaires, fournisseurs et catalogue des 8 accessoires (stock à 0).");
}

main()
  .catch((e) => {
    console.error("Erreur lors du nettoyage :", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
