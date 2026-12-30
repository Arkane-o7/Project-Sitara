import {defineConfig} from "vite";
import {readFileSync} from "node:fs";

export function publicTitle(ini) {
  const value=ini.match(/^ProjectName=(.+)$/m)?.[1].trim()
  if(!value) throw Error("Set ProjectName in desktop/Config/DefaultGame.ini")
  return value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
}

const config=new URL("../desktop/Config/DefaultGame.ini",import.meta.url)
export default defineConfig({
  plugins:[{
    name:"project-title",
    transformIndexHtml(html) {
      const title=publicTitle(readFileSync(config,"utf8"))
      return html.replaceAll("__PUBLIC_TITLE__",()=>title)
    }
  }],
  publicDir: "../build/web-data",
  build: {
    // package_web streams the original, verified inputs when building a ZIP alone.
    copyPublicDir: process.env.SITARA_ZIP_ONLY !== "1",
    target: "es2022", rolldownOptions:{input:{signal:"signal.html",versions:"versions.html",index:"index.html",flight:"flight.html",hangar:"hangar.html",history:"history.html"}}
  },
});
