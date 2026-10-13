"use server";

import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { driverSchema, type DriverFormData } from "@/schemas/driver.schema";
import type { DriverItem } from "@/types/driver.types";

export async function getDriversAction(): Promise<DriverItem[]> {
  await connection();

  try {
    let rawDrivers = await db.query.users.findMany({
      where: (users, { eq }) => eq(users.role, "driver"),
      orderBy: (users, { desc }) => [desc(users.createdAt)],
    });

    // Auto-seed initial certified provincial drivers if none exist yet
    if (rawDrivers.length === 0) {
      const defaultHash = await bcrypt.hash("password123", 10);
      const seedList = [
        {
          employeeId: "DRV-2024-001",
          fullName: "Roberto 'Bert' Mendoza",
          email: "roberto.mendoza@camarinesnorte.gov.ph",
          contactNumber: "0917-889-1021",
          capitolOffice: "Provincial General Services Office (PGSO)",
          position: "Senior Chauffeur & Heavy Vehicle Driver",
          licenseNo: "D02-14-082910",
          licenseType: "Professional (RC 1, 2, 3)",
          licenseExpiry: "2027-08-15",
        },
        {
          employeeId: "DRV-2024-002",
          fullName: "Eduardo 'Eddie' Santos",
          email: "eduardo.santos@camarinesnorte.gov.ph",
          contactNumber: "0920-554-3918",
          capitolOffice: "Provincial General Services Office (PGSO)",
          position: "Field Operations & Heavy Equipment Driver",
          licenseNo: "D02-11-049281",
          licenseType: "Professional (RC 1, 2, 3, 8)",
          licenseExpiry: "2027-11-20",
        },
        {
          employeeId: "DRV-2024-003",
          fullName: "Danilo 'Danny' Reyes",
          email: "danilo.reyes@camarinesnorte.gov.ph",
          contactNumber: "0939-218-4720",
          capitolOffice: "Provincial General Services Office (PGSO)",
          position: "Executive VIP & Ambulance Chauffeur",
          licenseNo: "D02-18-091823",
          licenseType: "Professional (RC 1, 2, 3)",
          licenseExpiry: "2026-11-10",
        },
        {
          employeeId: "DRV-2024-004",
          fullName: "Christopher 'Chris' Bautista",
          email: "christopher.bautista@camarinesnorte.gov.ph",
          contactNumber: "0918-672-9104",
          capitolOffice: "Provincial General Services Office (PGSO)",
          position: "Fleet Patrol & Utility Driver",
          licenseNo: "D02-20-037194",
          licenseType: "Professional (RC 1, 2)",
          licenseExpiry: "2028-02-28",
        },
      ];

      for (const s of seedList) {
        await db.insert(schema.users).values({
          employeeId: s.employeeId,
          fullName: s.fullName,
          email: s.email,
          contactNumber: s.contactNumber,
          capitolOffice: s.capitolOffice,
          position: s.position,
          licenseNo: s.licenseNo,
          licenseType: s.licenseType,
          licenseExpiry: new Date(s.licenseExpiry),
          passwordHash: defaultHash,
          role: "driver",
          isActive: true,
        });
      }

      rawDrivers = await db.query.users.findMany({
        where: (users, { eq }) => eq(users.role, "driver"),
        orderBy: (users, { desc }) => [desc(users.createdAt)],
      });
    }

    const today = new Date();
    return rawDrivers.map((d) => {
      let licenseStatus: "valid" | "expiring_soon" | "expired" | "missing" = "missing";
      let daysUntilExpiry: number | null = null;

      if (d.licenseExpiry) {
        const exp = new Date(d.licenseExpiry);
        const diffMs = exp.getTime() - today.getTime();
        daysUntilExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (daysUntilExpiry < 0) {
          licenseStatus = "expired";
        } else if (daysUntilExpiry <= 30) {
          licenseStatus = "expiring_soon";
        } else {
          licenseStatus = "valid";
        }
      }

      const formattedExpiry = d.licenseExpiry
        ? d.licenseExpiry instanceof Date
          ? d.licenseExpiry.toISOString().split("T")[0]
          : String(d.licenseExpiry)
        : null;

      return {
        id: d.id,
        employeeId: d.employeeId,
        fullName: d.fullName,
        email: d.email,
        contactNumber: d.contactNumber,
        capitolOffice: d.capitolOffice,
        position: d.position,
        licenseNo: d.licenseNo,
        licenseType: d.licenseType,
        licenseExpiry: formattedExpiry,
        licenseStatus,
        daysUntilExpiry,
        isActive: d.isActive,
        createdAt: d.createdAt,
      };
    });
  } catch (error) {
    console.error("Failed to fetch drivers:", error);
    return [];
  }
}

export async function createDriverAction(data: DriverFormData): Promise<{
  success: boolean;
  error?: string;
}> {
  const parseResult = driverSchema.safeParse(data);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Validation failed",
    };
  }

  const {
    employeeId,
    fullName,
    email,
    contactNumber,
    capitolOffice,
    position,
    licenseNo,
    licenseType,
    licenseExpiry,
  } = parseResult.data;

  try {
    const existingEmp = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.employeeId, employeeId.trim()),
    });
    if (existingEmp) {
      return {
        success: false,
        error: `Employee ID "${employeeId}" already exists.`,
      };
    }

    const existingEmail = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.email, email.trim().toLowerCase()),
    });
    if (existingEmail) {
      return {
        success: false,
        error: `Email address "${email}" is already registered.`,
      };
    }

    const passwordHash = await bcrypt.hash("password123", 10);

    await db.insert(schema.users).values({
      employeeId: employeeId.trim(),
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      contactNumber: contactNumber.trim(),
      capitolOffice: capitolOffice.trim(),
      position: position.trim(),
      licenseNo: licenseNo.trim(),
      licenseType: licenseType.trim(),
      licenseExpiry: new Date(licenseExpiry),
      role: "driver",
      isActive: true,
    });

    revalidatePath("/drivers");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Failed to create driver:", error);
    return {
      success: false,
      error: "Database error while registering driver.",
    };
  }
}

export async function toggleDriverDutyAction(
  id: number,
  newActiveState: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    await db
      .update(schema.users)
      .set({ isActive: newActiveState })
      .where(eq(schema.users.id, id));

    revalidatePath("/drivers");
    return { success: true };
  } catch (error) {
    console.error("Failed to toggle driver duty status:", error);
    return { success: false, error: "Could not update driver duty status." };
  }
}
