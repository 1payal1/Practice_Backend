jest.mock("../models/Product", () => ({
  find: jest.fn(),
}));

const Product = require("../models/Product");
const { getAllProducts } = require("../controllers/productController");

const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("productController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns products sorted newest first", async () => {
    const res = createResponse();
    const products = [{ name: "Mouse" }, { name: "Keyboard" }];
    const sort = jest.fn().mockResolvedValue(products);

    Product.find.mockReturnValue({ sort });

    await getAllProducts({}, res);

    expect(Product.find).toHaveBeenCalledWith();
    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.json).toHaveBeenCalledWith(products);
  });

  test("returns a server error when products cannot be loaded", async () => {
    const res = createResponse();
    Product.find.mockImplementation(() => {
      throw new Error("database unavailable");
    });

    await getAllProducts({}, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: "Server error" });
  });
});
