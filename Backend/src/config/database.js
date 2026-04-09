const mongoose = require("mongoose")

async function connectToDB() {
    const mongoUri = process.env.MONGO_URI

    if (!mongoUri || (typeof mongoUri === "string" && !mongoUri.startsWith("mongodb://") && !mongoUri.startsWith("mongodb+srv://"))) {
        console.log("Skipping database connection: set a valid MONGO_URI (mongodb:// or mongodb+srv://).")
        return
    }

    try {
        await mongoose.connect(mongoUri)

        console.log("Connected to Database")
    }
    catch (err) {
        console.log(err)
    }
}

module.exports = connectToDB