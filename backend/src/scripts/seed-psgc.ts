// // import XLSX from "xlsx";
// import { db } from "../config/db";
// import { provinces, cities, barangays } from "../db/schema";

// // Column names can differ slightly between releases. Check your file's header row.
// const CODE = "10-digit PSGC";
// const NAME = "Name";
// const LEVEL = "Geographic Level";

// const wb = XLSX.readFile("./src/data/PSGC-latest.xlsx");
// const fallbackSheetName = wb.SheetNames[wb.SheetNames.length - 1];
// const sheet =
//   wb.Sheets["PSGC"] ??
//   (fallbackSheetName ? wb.Sheets[fallbackSheetName] : undefined);
// if (!sheet) throw new Error("No worksheet found in PSGC-latest.xlsx");
// const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);

// const provinceRows: (typeof provinces.$inferInsert)[] = [];
// const cityRows: (typeof cities.$inferInsert)[] = [];
// const barangayRows: (typeof barangays.$inferInsert)[] = [];

// let region = "";
// let province = "";
// let city = "";

// // The file is in hierarchical order, so track the current parent as we go.
// for (const r of rows) {
//   const code = String(r[CODE] ?? "").padStart(10, "0");
//   const name = String(r[NAME] ?? "").trim();
//   const level = String(r[LEVEL] ?? "").trim();
//   if (!code || !name) continue;

//   switch (level) {
//     case "Reg":
//       region = code;
//       province = "";
//       city = "";
//       // NCR has no provinces. Create a pseudo-province so the dropdown flow is uniform.
//       if (name.includes("NCR") || name.includes("National Capital")) {
//         province = code;
//         provinceRows.push({
//           code,
//           name: "Metro Manila (NCR)",
//           regionCode: region,
//         });
//       }
//       break;
//     case "Prov":
//       province = code;
//       city = "";
//       provinceRows.push({ code, name, regionCode: region });
//       break;
//     case "Dist": // NCR districts: ignore, keep the pseudo-province
//       break;
//     case "City":
//     case "Mun":
//       city = code;
//       if (province)
//         cityRows.push({
//           code,
//           name,
//           provinceCode: province,
//           regionCode: region,
//         });
//       break;
//     case "SubMun": // Manila sub-municipalities: barangays attach to the city
//       break;
//     case "Bgy":
//       if (city) barangayRows.push({ code, name, cityCode: city });
//       break;
//   }
// }

// async function insertBatches<T>(
//   rows: T[],
//   insert: (batch: T[]) => Promise<unknown>,
// ) {
//   for (let i = 0; i < rows.length; i += 1000) {
//     await insert(rows.slice(i, i + 1000));
//   }
// }

// await insertBatches(provinceRows, (b) =>
//   db.insert(provinces).values(b).onConflictDoNothing(),
// );
// await insertBatches(cityRows, (b) =>
//   db.insert(cities).values(b).onConflictDoNothing(),
// );
// await insertBatches(barangayRows, (b) =>
//   db.insert(barangays).values(b).onConflictDoNothing(),
// );

// console.log(
//   `Seeded ${provinceRows.length} provinces, ${cityRows.length} cities, ${barangayRows.length} barangays`,
// );
// process.exit(0);
