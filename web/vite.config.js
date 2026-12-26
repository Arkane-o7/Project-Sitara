import {defineConfig} from "vite";
export default defineConfig({
  publicDir: "../build/web-data",
  build: {target: "es2022", rolldownOptions:{input:{index:"index.html",flight:"flight.html"}}},
});
