jest.mock("../models/User", () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));
jest.mock("bcryptjs", () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));
jest.mock("jsonwebtoken", () => ({
  sign: jest.fn(),
}));

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { signup, login } = require("../controllers/authController");

const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("authController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "test-secret";
  });

  test("signup creates a hashed user and returns a token", async () => {
    const req = {
      body: {
        name: "Payal",
        email: "PAYAL@example.com",
        password: "secret1",
      },
    };
    const res = createResponse();

    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue("hashed-password");
    User.create.mockResolvedValue({
      _id: "user-id",
      name: "Payal",
      email: "payal@example.com",
    });
    jwt.sign.mockReturnValue("jwt-token");

    await signup(req, res);

    expect(User.findOne).toHaveBeenCalledWith({ email: "payal@example.com" });
    expect(bcrypt.hash).toHaveBeenCalledWith("secret1", 10);
    expect(User.create).toHaveBeenCalledWith({
      name: "Payal",
      email: "PAYAL@example.com",
      password: "hashed-password",
    });
    expect(jwt.sign).toHaveBeenCalledWith(
      { id: "user-id" },
      "test-secret",
      { expiresIn: "7d" }
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      user: {
        id: "user-id",
        name: "Payal",
        email: "payal@example.com",
      },
      token: "jwt-token",
    });
  });

  test("signup rejects an existing email", async () => {
    const req = {
      body: {
        name: "Payal",
        email: "payal@example.com",
        password: "secret1",
      },
    };
    const res = createResponse();
    User.findOne.mockResolvedValue({ _id: "existing-user" });

    await signup(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: "Email already registered",
    });
    expect(User.create).not.toHaveBeenCalled();
  });

  test("login validates the password and returns a token", async () => {
    const req = {
      body: {
        email: "PAYAL@example.com",
        password: "secret1",
      },
    };
    const res = createResponse();
    const user = {
      _id: "user-id",
      name: "Payal",
      email: "payal@example.com",
      password: "hashed-password",
    };

    User.findOne.mockResolvedValue(user);
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockReturnValue("jwt-token");

    await login(req, res);

    expect(User.findOne).toHaveBeenCalledWith({ email: "payal@example.com" });
    expect(bcrypt.compare).toHaveBeenCalledWith("secret1", "hashed-password");
    expect(res.json).toHaveBeenCalledWith({
      user: {
        id: "user-id",
        name: "Payal",
        email: "payal@example.com",
      },
      token: "jwt-token",
    });
  });

  test("login rejects invalid credentials", async () => {
    const req = {
      body: {
        email: "payal@example.com",
        password: "wrong-password",
      },
    };
    const res = createResponse();

    User.findOne.mockResolvedValue({
      password: "hashed-password",
    });
    bcrypt.compare.mockResolvedValue(false);

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid email or password",
    });
  });
});
