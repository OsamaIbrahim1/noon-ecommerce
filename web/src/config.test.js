describe("API_URL", () => {
  const original = process.env.REACT_APP_API_URL;
  afterEach(() => {
    process.env.REACT_APP_API_URL = original;
    jest.resetModules();
  });

  test("falls back to localhost and strips trailing slashes", () => {
    delete process.env.REACT_APP_API_URL;
    expect(require("./config").API_URL).toBe("http://localhost:3000");

    jest.resetModules();
    process.env.REACT_APP_API_URL = "https://api.example.com//";
    expect(require("./config").API_URL).toBe("https://api.example.com");
  });
});
