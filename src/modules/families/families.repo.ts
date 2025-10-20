import { db } from "../../db/index";
import { families, familyMembers } from "../../db/schema/families";

export async function createFamilyWithAdmin(params: {
  name: string;
  timezone?: string;
  adminUserId: string;
}) {
  return await db.transaction(async (tx) => {
    const [fam] = await tx
      .insert(families)
      .values({
        name: params.name,
        timezone: params.timezone ?? "America/Sao_Paulo",
      })
      .returning();

    if (!fam) throw new Error("Failed to create family");

    await tx.insert(familyMembers).values({
      familyId: fam.id,
      userId: params.adminUserId, // ordem correta
      role: "HOUSE_ADMIN",
    });

    // O teste espera este formato:
    return { family: fam };
  });
}
