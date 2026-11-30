require("dotenv").config();

const bcrypt = require("bcryptjs");
const db = require("./db");

async function seed() {
  await db.initDb();

  const users = [
    {
      username: "admin01",
      password: "admin123",
      fullName: "OnPark Administrator",
      email: "official.onpark7@gmail.com",
      role: "admin",
      mustChangePassword: 0,
    },
    {
      username: "client01",
      password: "client123",
      fullName: "OnPark Client",
      email: "client@onpark.id",
      role: "client",
      mustChangePassword: 0,
    },
  ];

  for (const user of users) {
    const passwordHash = await bcrypt.hash(user.password, 10);
    await db.run(
      `
        INSERT OR IGNORE INTO users (
          username,
          password_hash,
          full_name,
          email,
          role,
          must_change_password
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        user.username,
        passwordHash,
        user.fullName,
        user.email,
        user.role,
        user.mustChangePassword,
      ]
    );
  }

  const countRow = await db.get(
    "SELECT COUNT(*) AS count FROM parking_locations"
  );
  const locationCount = countRow ? countRow.count : 0;

  if (locationCount === 0) {
    const locations = [
      {
        name: "Central Mall Parking",
        address: "Jl. MH Thamrin No. 1, Jakarta Pusat, Jakarta",
        latitude: -6.195,
        longitude: 106.823,
        totalSlots: 20,
        price: 5000,
      },
      {
        name: "City Center Parking",
        address: "Jl. Jalur Sutera Bar., Alam Sutera, Tangerang",
        latitude: -6.2246,
        longitude: 106.6527,
        totalSlots: 15,
        price: 4000,
      },
      {
        name: "Grand Parking",
        address: "Jl. Jend. Ahmad Yani No. 1, Bekasi Selatan, Bekasi",
        latitude: -6.2484,
        longitude: 106.9924,
        totalSlots: 25,
        price: 3000,
      },
    ];

    for (const location of locations) {
      const result = await db.run(
        `
          INSERT INTO parking_locations (
            name,
            address,
            latitude,
            longitude,
            total_slots,
            price_per_hour
          )
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        [
          location.name,
          location.address,
          location.latitude,
          location.longitude,
          location.totalSlots,
          location.price,
        ]
      );

      const locationId = result.lastInsertRowid;

      for (let i = 1; i <= location.totalSlots; i++) {
        const slotNumber = `S-${String(i).padStart(2, "0")}`;
        const vehicleType = i % 3 === 0 ? "motor" : "mobil";
        await db.run(
          `
            INSERT INTO parking_slots (
              parking_location_id,
              slot_number,
              vehicle_type,
              status
            )
            VALUES (?, ?, ?, 'available')
          `,
          [locationId, slotNumber, vehicleType]
        );
      }
    }
  }

  console.log("OnPark seed completed!");
  await db.close();
}

seed().catch(async (error) => {
  console.error("Seed failed:", error);
  await db.close();
  process.exitCode = 1;
});
