import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Adresse email invalide."),
  password: z.string().min(1, "Le mot de passe est requis."),
});

export const shopSchema = z.object({
  name: z.string().trim().min(2, "Le nom de la boutique est requis.").max(255),
  location: z.string().trim().max(255).optional().nullable().transform((v) => (v ? v : null)),
  phone: z.string().trim().max(50).optional().nullable().transform((v) => (v ? v : null)),
  isActive: z.boolean().default(true),
  managerId: z.coerce.number().int().positive().optional().nullable(),
});

export const brandSchema = z.object({
  name: z.string().trim().min(2, "Le nom de la marque est requis.").max(120),
  isActive: z.boolean().default(true),
});

export const formatSchema = z.object({
  label: z.string().trim().min(1, "Le libellé du format est requis (ex: 12 kg).").max(80),
  weightKg: z.coerce.number().positive("Le poids doit être positif."),
  isActive: z.boolean().default(true),
});

export const priceGridSchema = z.object({
  brandId: z.coerce.number().int().positive("La marque est requise."),
  formatId: z.coerce.number().int().positive("Le format est requis."),
  rechargePrice: z.coerce.number().positive("Le prix de recharge doit être positif."),
  newBottlePrice: z.coerce.number().positive("Le prix nouvelle bouteille doit être positif."),
  costPrice: z.coerce.number().min(0, "Le prix de revient ne peut pas être négatif.").default(0),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Le nom du fournisseur est requis.").max(255),
  contact: z.string().trim().max(255).optional().nullable().transform((v) => (v ? v : null)),
  address: z.string().trim().max(255).optional().nullable().transform((v) => (v ? v : null)),
});

export const gasStockUpsertSchema = z.object({
  shopId: z.coerce.number().int().positive("La boutique est requise."),
  brandId: z.coerce.number().int().positive("La marque est requise."),
  formatId: z.coerce.number().int().positive("Le format est requis."),
  fullQuantity: z.coerce.number().int().min(0),
  emptyQuantity: z.coerce.number().int().min(0),
  alertThreshold: z.coerce.number().int().min(0).default(5),
  reason: z.string().trim().min(3, "Un motif est obligatoire.").max(500).default("Initialisation du stock"),
});

export const gasStockAdjustSchema = z.object({
  fullQuantity: z.coerce.number().int().min(0, "Quantité pleine invalide."),
  emptyQuantity: z.coerce.number().int().min(0, "Quantité vide invalide."),
  alertThreshold: z.coerce.number().int().min(0, "Seuil invalide."),
  reason: z.string().trim().min(3, "Un motif d'ajustement est obligatoire (min. 3 caractères).").max(500),
});

export const gasSaleCreateSchema = z.object({
  shopId: z.coerce.number().int().positive("La boutique est requise."),
  brandId: z.coerce.number().int().positive("La marque est requise."),
  formatId: z.coerce.number().int().positive("Le format est requis."),
  saleType: z.enum(["RECHARGE", "NEW_BOTTLE"]),
  quantity: z.coerce.number().int().min(1, "La quantité doit être au moins 1."),
  unitPrice: z.coerce.number().positive().optional(),
  customerName: z.string().trim().max(255).optional().nullable().transform((v) => (v ? v : null)),
});

export const gasSaleUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(1, "La quantité doit être au moins 1."),
  saleType: z.enum(["RECHARGE", "NEW_BOTTLE"]),
  unitPrice: z.coerce.number().positive("Le prix unitaire doit être positif."),
  customerName: z.string().trim().max(255).optional().nullable().transform((v) => (v ? v : null)),
  reason: z.string().trim().min(3, "Indiquez le motif de correction.").max(500).default("Correction administrateur"),
});

export const accessorySchema = z.object({
  name: z.string().trim().min(2, "Le nom de l'accessoire est requis.").max(255),
  category: z.string().trim().min(1).max(120).default("Accessoire"),
  price: z.coerce.number().positive("Le prix doit être positif."),
  costPrice: z.coerce.number().min(0).default(0),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  alertThreshold: z.coerce.number().int().min(0).default(5),
  isActive: z.boolean().default(true),
});

export const accessorySaleCreateSchema = z.object({
  shopId: z.coerce.number().int().positive("La boutique est requise."),
  accessoryId: z.coerce.number().int().positive("L'accessoire est requis."),
  quantity: z.coerce.number().int().min(1, "La quantité doit être au moins 1."),
  customerName: z.string().trim().max(255).optional().nullable().transform((v) => (v ? v : null)),
});

export const purchaseCreateSchema = z.object({
  supplierId: z.coerce.number().int().positive("Le fournisseur est requis."),
  shopId: z.coerce.number().int().positive("La boutique est requise."),
  brandId: z.coerce.number().int().positive("La marque est requise."),
  formatId: z.coerce.number().int().positive("Le format est requis."),
  quantity: z.coerce.number().int().min(1, "La quantité doit être au moins 1."),
  unitCost: z.coerce.number().min(0).default(0),
  status: z.enum(["ORDERED", "RECEIVED", "CANCELLED"]).default("RECEIVED"),
  deliveryDate: z.string().min(1, "La date est requise."),
});

export const purchaseUpdateSchema = z.object({
  status: z.enum(["ORDERED", "RECEIVED", "CANCELLED"]),
});

export const expenseSchema = z.object({
  shopId: z.coerce.number().int().positive("La boutique est requise."),
  category: z.string().trim().min(2, "La catégorie est requise.").max(120),
  description: z.string().trim().min(2, "La description est requise.").max(500),
  amount: z.coerce.number().positive("Le montant doit être positif."),
  expenseDate: z.string().min(1, "La date est requise."),
});

export const auditCreateSchema = z.object({
  shopId: z.coerce.number().int().positive("La boutique est requise."),
  brandId: z.coerce.number().int().positive("La marque est requise."),
  formatId: z.coerce.number().int().positive("Le format est requis."),
  physicalFull: z.coerce.number().int().min(0, "Comptage pleines invalide."),
  physicalEmpty: z.coerce.number().int().min(0, "Comptage vides invalide."),
  notes: z.string().trim().max(1000).optional().nullable().transform((v) => (v ? v : null)),
});

export const transferCreateSchema = z
  .object({
    fromShopId: z.coerce.number().int().positive("Boutique source requise."),
    toShopId: z.coerce.number().int().positive("Boutique destinataire requise."),
    brandId: z.coerce.number().int().positive("Marque requise."),
    formatId: z.coerce.number().int().positive("Format requis."),
    quantity: z.coerce.number().int().min(1),
  })
  .refine((d) => d.fromShopId !== d.toShopId, {
    message: "Les boutiques source et destination doivent être différentes.",
    path: ["toShopId"],
  });

export const transferUpdateSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Le nom est requis.").max(255),
  email: z.string().trim().email("Email invalide.").max(255),
  password: z.string().min(6, "Minimum 6 caractères.").max(255),
  role: z.enum(["SUPER_ADMIN", "MANAGER", "SUPERVISOR"]).default("MANAGER"),
  shopId: z.coerce.number().int().positive().optional().nullable(),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2, "Le nom est requis.").max(255),
  email: z.string().trim().email("Email invalide.").max(255),
  password: z.string().min(6, "Minimum 6 caractères.").max(255).optional().or(z.literal("")),
  role: z.enum(["SUPER_ADMIN", "MANAGER", "SUPERVISOR"]),
  shopId: z.coerce.number().int().positive().optional().nullable(),
});
