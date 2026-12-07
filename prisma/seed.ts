import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

interface SeedVariant {
  group: string;
  option: string;
  priceDelta: number;
  isPriceOverride: boolean;
}

interface SeedItem {
  name: string;
  price: number;
  description?: string;
  variants?: SeedVariant[];
}

interface SeedCategory {
  name: string;
  slug: string;
  type: "BEVERAGE" | "FOOD";
  sortOrder: number;
  items: SeedItem[];
}

interface MenuSeedData {
  categories: SeedCategory[];
}

function formatReceiptDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

async function main() {
  console.log("Seeding Monokrom Coffee Space database...");

  // 1. Seed default users
  const ownerHash = await bcrypt.hash("owner123", 10);
  const kasirHash = await bcrypt.hash("kasir123", 10);

  const owner = await prisma.user.upsert({
    where: { username: "owner" },
    update: {},
    create: {
      name: "Owner Monokrom",
      username: "owner",
      passwordHash: ownerHash,
      role: "OWNER",
      isActive: true,
    },
  });

  const brian = await prisma.user.upsert({
    where: { username: "brian" },
    update: {},
    create: {
      name: "Brian",
      username: "brian",
      passwordHash: kasirHash,
      role: "CASHIER",
      isActive: true,
    },
  });

  const nadia = await prisma.user.upsert({
    where: { username: "nadia" },
    update: {},
    create: {
      name: "Nadia",
      username: "nadia",
      passwordHash: kasirHash,
      role: "CASHIER",
      isActive: true,
    },
  });

  // 2. Seed menu categories & items from docs/menu-seed.json
  const seedPath = path.join(process.cwd(), "docs", "menu-seed.json");
  const raw = fs.readFileSync(seedPath, "utf-8");
  const menuData: MenuSeedData = JSON.parse(raw);

  const existingCatCount = await prisma.category.count();
  if (existingCatCount === 0) {
    for (const cat of menuData.categories) {
      const createdCat = await prisma.category.create({
        data: {
          name: cat.name,
          slug: cat.slug,
          type: cat.type,
          sortOrder: cat.sortOrder,
        },
      });

      for (const item of cat.items) {
        const defaultDrinkVariants: SeedVariant[] =
          cat.type === "BEVERAGE" &&
          item.name !== "Air Mineral" &&
          item.name !== "Espresso Shot" &&
          (!item.variants || item.variants.length === 0)
            ? [
                { group: "Suhu", option: "Ice", priceDelta: 0, isPriceOverride: false },
                { group: "Suhu", option: "Hot", priceDelta: 0, isPriceOverride: false },
              ]
            : [];

        const variants = item.variants && item.variants.length > 0 ? item.variants : defaultDrinkVariants;

        await prisma.menuItem.create({
          data: {
            categoryId: createdCat.id,
            name: item.name,
            description: item.description ?? null,
            basePrice: item.price,
            hasVariants: variants.length > 0,
            isAvailable: true,
            variants: {
              create: variants.map((v) => ({
                groupName: v.group,
                optionName: v.option,
                priceDelta: v.priceDelta,
                isPriceOverride: v.isPriceOverride,
              })),
            },
          },
        });
      }
    }
    console.log("Menu items seeded successfully.");
  }

  // 3. Seed realistic shifts & demo orders if none exist yet
  const existingOrders = await prisma.order.count();
  if (existingOrders === 0) {
    const allItems = await prisma.menuItem.findMany({
      include: { category: true, variants: true },
    });
    const byName = (n: string) =>
      allItems.find((i) => i.name.toLowerCase() === n.toLowerCase()) ?? allItems[0];

    const popularPool = [
      byName("Kopsu Aren"),
      byName("Kopsu Monokrom"),
      byName("Pandan Latte"),
      byName("Matcha OG"),
      byName("Pistachio Matcha"),
      byName("Coklat Matcha"),
      byName("Choco OG"),
      byName("Choco Caramel"),
      byName("Lychee Tea"),
      byName("Americano OG"),
      byName("Caramel Machiato"),
      byName("Red Velvet Latte"),
      byName("Katsu Matah + Telor"),
      byName("Katsu Mentai + Telor"),
      byName("Dadar Taichan Crispy"),
      byName("Dimsum Mentai isi 4"),
      byName("Dimsum Monokrom isi 5"),
      byName("Kue Balok"),
      byName("Pancong Cocho Crunchy"),
      byName("Mix Platter"),
      byName("Kentang Goreng"),
      byName("Indomie Kuah / Goreng + Telor"),
      byName("Ketan Susu Coklat Keju"),
    ];

    const now = new Date();
    // Create closed shifts for previous 6 days + 1 OPEN shift today for Brian
    const shiftsByDay: { dayOffset: number; shiftId: number; userId: number }[] = [];

    for (let dayOffset = 6; dayOffset >= 1; dayOffset--) {
      const openDate = new Date(now);
      openDate.setDate(now.getDate() - dayOffset);
      openDate.setHours(10, 0, 0, 0);
      const closeDate = new Date(openDate);
      closeDate.setHours(23, 30, 0, 0);
      const cashier = dayOffset % 2 === 0 ? brian : nadia;

      const s = await prisma.shift.create({
        data: {
          userId: cashier.id,
          openingCash: 300000,
          expectedCash: 300000,
          closingCash: 300000,
          status: "CLOSED",
          openedAt: openDate,
          closedAt: closeDate,
        },
      });
      shiftsByDay.push({ dayOffset, shiftId: s.id, userId: cashier.id });
    }

    const todayOpen = new Date(now);
    todayOpen.setHours(10, 0, 0, 0);
    const activeShift = await prisma.shift.create({
      data: {
        userId: brian.id,
        openingCash: 300000,
        status: "OPEN",
        openedAt: todayOpen,
      },
    });
    shiftsByDay.push({ dayOffset: 0, shiftId: activeShift.id, userId: brian.id });

    // Deterministic pseudo-random helper for consistent great analytics
    let seedNum = 42;
    const rand = () => {
      seedNum = (seedNum * 1664525 + 1013904223) % 4294967296;
      return seedNum / 4294967296;
    };

    const hoursPattern = [10, 11, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20, 20, 21, 21, 21, 22, 22, 23];

    for (const sInfo of shiftsByDay) {
      const orderCount = sInfo.dayOffset === 0 ? 18 : 10 + Math.floor(rand() * 8);
      let cashSumForShift = 0;

      for (let seq = 1; seq <= orderCount; seq++) {
        const orderDate = new Date(now);
        orderDate.setDate(now.getDate() - sInfo.dayOffset);
        const maxHour = sInfo.dayOffset === 0 ? Math.max(10, Math.min(now.getHours(), 23)) : 23;
        const candidateHours = hoursPattern.filter((h) => h <= maxHour);
        const h = candidateHours[Math.floor(rand() * candidateHours.length)] ?? 14;
        const m = Math.floor(rand() * 59);
        orderDate.setHours(h, m, Math.floor(rand() * 59), 0);

        const datePrefix = formatReceiptDate(orderDate);
        const receiptCode = `${datePrefix}/${String(seq).padStart(5, "0")}`;
        const standNumber = String(1 + ((seq * 3 + sInfo.dayOffset * 5) % 35));
        const orderType = rand() < 0.72 ? "DINE_IN" : "TAKEAWAY";
        const paymentMethod = rand() < 0.58 ? "QRIS" : "CASH";
        const itemCount = 1 + Math.floor(rand() * 3);

        const chosenItems: {
          menuItemId: number;
          itemNameSnapshot: string;
          categoryTypeSnapshot: string;
          selectedVariantsJson: string | null;
          notes: string | null;
          unitPrice: number;
          quantity: number;
          lineTotal: number;
        }[] = [];

        for (let k = 0; k < itemCount; k++) {
          const item = popularPool[Math.floor(rand() * popularPool.length)];
          const qty = rand() < 0.78 ? 1 : 2;
          let unitPrice = item.basePrice;
          let nameSnap = item.name;
          let notes: string | null = null;
          let variantJson: string | null = null;

          if (item.name === "Kue Balok") {
            const packs = [
              { opt: "2 pcs", price: 8000, label: "kue balok isi 2" },
              { opt: "3 pcs", price: 12000, label: "kue balok isi 3" },
              { opt: "4 pcs", price: 15000, label: "kue balok isi 4" },
            ];
            const picked = packs[Math.floor(rand() * packs.length)];
            unitPrice = picked.price;
            nameSnap = picked.label;
            notes = rand() < 0.5 ? "taro, cklt" : "matcha, tiramisu";
            variantJson = JSON.stringify({ Paket: picked.opt, Rasa: notes });
          } else if (item.category.type === "BEVERAGE" && item.hasVariants) {
            const suhu = rand() < 0.85 ? "Ice" : "Hot";
            variantJson = JSON.stringify({ Suhu: suhu });
            notes = suhu === "Ice" && rand() < 0.25 ? "less sugar" : null;
          } else if (item.name.includes("Indomie")) {
            const tipe = rand() < 0.5 ? "Goreng" : "Kuah";
            variantJson = JSON.stringify({ Tipe: tipe });
            notes = tipe;
          }

          chosenItems.push({
            menuItemId: item.id,
            itemNameSnapshot: nameSnap,
            categoryTypeSnapshot: item.category.type,
            selectedVariantsJson: variantJson,
            notes,
            unitPrice,
            quantity: qty,
            lineTotal: unitPrice * qty,
          });
        }

        const subtotal = chosenItems.reduce((acc, cur) => acc + cur.lineTotal, 0);
        const totalQty = chosenItems.reduce((acc, cur) => acc + cur.quantity, 0);
        const grandTotal = subtotal;

        let cashReceived = grandTotal;
        let changeAmount = 0;
        if (paymentMethod === "CASH") {
          const presets = [20000, 50000, 100000, 150000];
          const chosenCash = presets.find((p) => p >= grandTotal) ?? grandTotal;
          cashReceived = chosenCash;
          changeAmount = chosenCash - grandTotal;
          cashSumForShift += grandTotal;
        }

        await prisma.order.create({
          data: {
            receiptCode,
            userId: sInfo.userId,
            shiftId: sInfo.shiftId,
            standNumber,
            orderType,
            status: "PAID",
            paymentMethod,
            totalItems: chosenItems.length,
            totalQty,
            subtotal,
            discountAmount: 0,
            grandTotal,
            cashReceived,
            changeAmount,
            reprintCount: 0,
            createdAt: orderDate,
            items: {
              create: chosenItems,
            },
          },
        });
      }

      if (sInfo.dayOffset > 0) {
        await prisma.shift.update({
          where: { id: sInfo.shiftId },
          data: {
            expectedCash: 300000 + cashSumForShift,
            closingCash: 300000 + cashSumForShift,
          },
        });
      }
    }

    console.log("Demo shifts and orders seeded successfully.");
  }

  console.log(`Ready! Accounts: owner (${owner.username}/owner123), kasir (${brian.username}/kasir123)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
