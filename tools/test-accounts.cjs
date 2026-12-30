const {randomBytes} = require("node:crypto");
const {execFileSync} = require("node:child_process");
const assert = require("node:assert/strict");
const web = "http://127.0.0.1:"+(process.env.WEB_PORT || 3000);
const accounts = new Set();

function database(sql) {
  return execFileSync("docker",["compose","exec","-T","db","psql","-XAtq","-v","ON_ERROR_STOP=1",
    "-U","aniwhere","-d","aniwhere"],{cwd:__dirname+"/..",input:sql,encoding:"utf8",timeout:15000}).trim();
}
function temporary() {
  const username = "test_"+randomBytes(9).toString("hex");
  accounts.add(username);
  return {username,password:randomBytes(24).toString("hex")};
}
async function viewer(page,data,status=200) {
  const response=await page.request.post(web+"/api/viewer",{headers:{origin:web},data});
  assert.equal(response.status(),status,data.action);
  if (status===200) return response.json();
}
async function register(page) {
  const account=temporary();
  await viewer(page,{action:"register",...account});
  return account;
}
async function open(page,slot=0,number=1,status=200) {
  const response=await page.request.post(web+"/api/playback/neon-ronin-s1e"+number,
    {headers:{origin:web,"x-profile":String(slot)}});
  assert.equal(response.status(),status,"playback");
  if (status===200) return response.json();
}
function cleanup() {
  for (const user of accounts) {
    assert.match(user,/^test_[a-f0-9]{18}$/);
    database("DELETE FROM viewers WHERE username='"+user+"';");
    accounts.delete(user);
  }
}
module.exports={temporary,database,viewer,register,open,cleanup,web};
