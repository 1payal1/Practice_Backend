jest.mock("jsonwebtoken", () => ({
  verify: jest.fn(),
}));
jest.mock("../models/User", () => ({
  findById: jest.fn(),
}));

const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");

describe("authMiddleware", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("sets req.user for a valid bearer token", async () => {
    const req = {
      headers: { authorization: "Bearer valid-token" },
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();
    const user = { _id: "user-id", email: "payal@example.com" };
    const select = jest.fn().mockResolvedValue(user);

    jwt.verify.mockReturnValue({ id: "user-id" });
    User.findById.mockReturnValue({ select });

    await protect(req, res, next);

    expect(jwt.verify).toHaveBeenCalledWith("valid-token", process.env.JWT_SECRET);
    expect(User.findById).toHaveBeenCalledWith("user-id");
    expect(select).toHaveBeenCalledWith("-password");
    expect(req.user).toBe(user);
    expect(next).toHaveBeenCalledTimes(1);
  });

  test("rejects requests without a bearer token", async () => {
    const req = { headers: {} };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: "Not authorized, no token",
    });
    expect(next).not.toHaveBeenCalled();
  });

  test("rejects invalid tokens", async () => {
    const req = {
      headers: { authorization: "Bearer invalid-token" },
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();
    jwt.verify.mockImplementation(() => {
      throw new Error("invalid signature");
    });

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: "Not authorized, invalid token",
    });
    expect(next).not.toHaveBeenCalled();
  });
});
