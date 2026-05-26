import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

export async function POST(req: Request) {
  try {
    const { email, full_name, invitation_url, role } = await req.json();

    if (!email || !invitation_url) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // ✅ SMTP Transport (fixed identity)
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: Number(process.env.SMTP_PORT) === 465, // true only for 465
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const html = `
      <p>Hello ${full_name || "there"},</p>
      <p>
        You were invited to join Hopper POS as ${role || "Staff Member"}.
      </p>
      <p>Open this link to accept your invitation:</p>
      <p><a href="${invitation_url}">${invitation_url}</a></p>
      <p>If you were not expecting this email, you can ignore it.</p>
      <p>Hopper POS</p>
    `;

    const text = `Hello ${full_name || "there"},

      You were invited to join Hopper POS as ${role || "Staff Member"}.

      Open this link to accept your invitation:
      ${invitation_url}

      If you were not expecting this email, you can ignore it.

      Hopper POS
    `;

    // ✅ Send email
    await transporter.sendMail({
      from: `"Hopper POS" <${process.env.SMTP_USER}>`,
      to: email,
      subject: "Hopper POS staff invitation",
      text,
      html,
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error("EMAIL ERROR:", error);
    return NextResponse.json(
      { success: false, error: "Failed to send email" },
      { status: 500 }
    );
  }
}