import nodemailer from "nodemailer";

// With EMAIL_DISABLED=true (local dev, tests, CI) nothing is sent; the message is logged instead.
const sendEmailService = async ({
  to = "",
  subject = "no-reply",
  message = "<h1>no message</h1>",
  attachments = [],
}) => {
  if (process.env.EMAIL_DISABLED === "true") {
    console.log(`[email disabled] to=${to} subject="${subject}"`);
    return true;
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL,
      pass: process.env.EMAIL_PASSWORD,
    },
  });
  const info = await transporter.sendMail({
    from: `"Noon Store" <${process.env.EMAIL}>`,
    to,
    subject,
    html: message,
    attachments,
  });

  return info.accepted.length > 0;
};

export default sendEmailService;
