import transporter from "../config/mail.js";

const sendOTP = async (email, otp) => {

  await transporter.sendMail({

    from: process.env.EMAIL_USER,

    to: email,

    subject: "Snapfolio OTP Verification",

    html: `
      <h2>Your OTP Code</h2>
      <h1>${otp}</h1>
      <p>This OTP expires in 5 minutes.</p>
    `,

  });

};

export default sendOTP;