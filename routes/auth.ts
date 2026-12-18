import express from "express";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { users as userSchema } from "../db/schema";
import { OAuth2Client } from "google-auth-library";
import { googleClientId } from "../config";
import { signToken } from "../middleware/jwt";

const router = express.Router();
const client = new OAuth2Client();

router.post("/", async (req, res) => {
  const { credential } = req.body;

  try {
    // The audience is ours, never the client's: a token minted for another
    // Google client must not sign anyone in here.
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: googleClientId,
    });

    const payload = ticket.getPayload();

    // An address Google hasn't verified isn't proof of who is signing in
    if (!payload?.email || payload.email_verified !== true) {
      return res.status(401).json({ message: "Invalid token" });
    }

    // Emails are stored trimmed and lower-cased, and unique, so Foo@x.com
    // and foo@x.com are one user
    const email = payload.email.trim().toLowerCase();

    // Two sign-ins at once (double click, two tabs) both reach the insert;
    // the unique index lets one win and the other read its row
    await db
      .insert(userSchema)
      .values({ email, name: payload.name })
      .onConflictDoNothing({ target: userSchema.email });

    const [user] = await db
      .select()
      .from(userSchema)
      .where(eq(userSchema.email, email));

    const token = signToken({
      id: user.id,
      email,
      name: user.name,
    });

    res.status(200).json({ payload, token });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: "Could not verify the Google sign-in" });
  }
});

export default router;
