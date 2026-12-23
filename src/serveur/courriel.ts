import "server-only";
import nodemailer from "nodemailer";

const { SMTP_HOTE, SMTP_PORT, SMTP_UTILISATEUR, SMTP_MOT_DE_PASSE, SMTP_EXPEDITEUR } = process.env;
const hote = SMTP_HOTE || "smtp.gmail.com";
const port = Number(SMTP_PORT || 465);
const local = hote === "localhost" || hote === "127.0.0.1";
const configure = Boolean(SMTP_UTILISATEUR && SMTP_MOT_DE_PASSE) || (Boolean(SMTP_HOTE) && local);

/** En développement, sans SMTP, le message s'affiche dans le terminal. */
export const courrielActif = () => configure || process.env.NODE_ENV !== "production";

export async function envoyerReinitialisation(email: string, nom: string, lien: string): Promise<void> {
  const text = `Bonjour ${nom},

Quelqu'un a demandé un nouveau mot de passe pour votre compte Calebasse. Si c'est vous, ouvrez ce lien :

${lien}

Il est valable une heure et ne sert qu'une fois.
Si ce n'est pas vous, ignorez ce message : votre mot de passe reste le même.
`;
  if (!configure) {
    console.log(`\n--- E-mail pour ${email} (SMTP non configuré) ---\n${text}---\n`);
    return;
  }
  const transport = nodemailer.createTransport({
    host: hote,
    port,
    secure: port === 465,
    requireTLS: !local,
    auth: SMTP_UTILISATEUR && SMTP_MOT_DE_PASSE ? { user: SMTP_UTILISATEUR, pass: SMTP_MOT_DE_PASSE } : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 10_000,
  });
  await transport.sendMail({
    from: { name: "Calebasse", address: SMTP_EXPEDITEUR || SMTP_UTILISATEUR || "calebasse@localhost" },
    to: email,
    subject: "Votre nouveau mot de passe Calebasse",
    text,
  });
}
