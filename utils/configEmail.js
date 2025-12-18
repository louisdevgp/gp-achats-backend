import nodemailer from 'nodemailer';

const {
    MAIL_HOST,
    MAIL_PORT,
    MAIL_USER,
    MAIL_PASS,
    MAIL_FROM
} = process.env;

if (!MAIL_HOST || !MAIL_PORT || !MAIL_USER || !MAIL_PASS) {
    throw new Error('Missing mail configuration in environment variables (MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASS).');
}

const transporter = nodemailer.createTransport({
    host: MAIL_HOST,
    port: Number(MAIL_PORT) || 587,
    secure: Number(MAIL_PORT) === 465, // true for 465, false for other ports
    auth: {
        user: MAIL_USER,
        pass: MAIL_PASS
    }
});

// optional verification at startup
transporter.verify().catch((err) => {
    // don't crash production apps on transient SMTP issues; rethrow if you prefer strict behavior
    // console.warn('Mail transporter verification failed:', err);
});



export default transporter;