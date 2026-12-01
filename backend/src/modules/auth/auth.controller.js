
const { loginUser } = require("./auth.service");

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const result = await loginUser(email, password);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: result,
        });
    } catch (error) {
        console.error("Login error:", error.message);

        const clientErrors = [
            "Please enter a valid email",
            "Password is required",
            "Invalid email or password",
            "Your account is inactive",
        ];

        const statusCode = clientErrors.includes(error.message) ? 401 : 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode === 401
                ? error.message
                : "Internal server error",
        });
    }
};

module.exports = { login };
