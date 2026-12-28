
const crypto = require("crypto");


// CREATE A FINGERPRINT FROM A PASSWORD HASH
function createPasswordFingerprint(passwordHash) {

    if (
        typeof passwordHash !== "string" ||
        !passwordHash
    ) {

        throw new Error("Invalid password hash.");

    }

    return crypto
        .createHash("sha256")
        .update(passwordHash, "utf8")
        .digest("hex");

}


module.exports = {
    createPasswordFingerprint
};
