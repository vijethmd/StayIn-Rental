require("dotenv").config();
const mongoose = require('mongoose');
const initData = require("./data.js");
const Listing = require("../models/listing.js");
const mbxGeocoding = require('@mapbox/mapbox-sdk/services/geocoding');

const Mongo_url = process.env.ATLAS_DB || "mongodb://127.0.0.1:27017/StayIn";

// Demo owner id stamped on every seeded listing.
// Replace with a real User _id (e.g. one you registered) to "own" the seed data.
const DEMO_OWNER = "6532b482a4e7bbebc8c4a9aa";

// The Listing model requires a GeoJSON `geometry`. When a valid MAP_TOKEN is set we
// forward-geocode each listing's location; otherwise (offline / placeholder token)
// we fall back to a default point so that seeding always succeeds.
const mapToken = process.env.MAP_TOKEN;
let geocodingClient = null;
try {
    if (mapToken) geocodingClient = mbxGeocoding({ accessToken: mapToken });
} catch (e) {
    geocodingClient = null; // malformed/placeholder token → seed with default geometry
}
const DEFAULT_GEOMETRY = { type: "Point", coordinates: [78.9629, 20.5937] };

async function geocode(query) {
    if (!geocodingClient) return DEFAULT_GEOMETRY;
    try {
        const res = await geocodingClient.forwardGeocode({ query, limit: 1 }).send();
        return (res.body.features[0] && res.body.features[0].geometry) || DEFAULT_GEOMETRY;
    } catch (e) {
        return DEFAULT_GEOMETRY; // invalid token / offline → fall back gracefully
    }
}

main()
    .then(() => console.log("Successfully Connected Mongoose"))
    .catch((err) => console.log(err));

async function main() {
    await mongoose.connect(Mongo_url);
}

const initDB = async () => {
    await Listing.deleteMany({});
    const seeded = [];
    for (const obj of initData.data) {
        const geometry = await geocode(`${obj.location}, ${obj.country}`);
        seeded.push({ ...obj, owner: DEMO_OWNER, geometry });
    }
    await Listing.insertMany(seeded);
    console.log(`data was initialized ... (${seeded.length} listings)`);
    await mongoose.disconnect();
};

initDB();
