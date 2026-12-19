'use strict'
const {DatabaseSync}=require('node:sqlite')
const path=require('node:path'),fs=require('node:fs')
module.exports=function openStore(filename){
 fs.mkdirSync(path.dirname(filename),{recursive:true})
 const db=new DatabaseSync(filename)
 db.exec('pragma foreign_keys=on;pragma busy_timeout=5000;pragma user_version=1;')
 const one=(sql,...args)=>db.prepare(sql).get(...args)
 const all=(sql,...args)=>db.prepare(sql).all(...args)
 const run=(sql,...args)=>db.prepare(sql).run(...args)
 db.exec('CREATE TABLE IF NOT EXISTS editions(shop TEXT,rev INTEGER,owner TEXT,live INTEGER,raw TEXT,info TEXT,at TEXT,PRIMARY KEY(shop,rev));')
 // 只保存与特定店铺版次关联的库存问询，不记录问题文本、对话、清单或原始 Cookie。
 db.exec(`CREATE TABLE IF NOT EXISTS stock_questions(
   id TEXT PRIMARY KEY,shop TEXT,rev INTEGER,visitor TEXT,product INTEGER,
   created INTEGER NOT NULL,reply TEXT,answered INTEGER,
   UNIQUE(shop,rev,visitor,product),FOREIGN KEY(shop,rev) REFERENCES editions(shop,rev)
 );`)
 db.exec('CREATE TABLE IF NOT EXISTS stock_helpers(shop TEXT PRIMARY KEY,helper TEXT NOT NULL,granted INTEGER NOT NULL)')
 if(!all('pragma table_info(stock_questions)').some(c=>c.name==='responder'))db.exec("alter table stock_questions add column responder TEXT")
 db.exec('CREATE TABLE IF NOT EXISTS merchants(handle TEXT PRIMARY KEY,owner TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,digest BLOB NOT NULL);CREATE TABLE IF NOT EXISTS merchant_sessions(token TEXT PRIMARY KEY,owner TEXT NOT NULL,expiry INTEGER NOT NULL);')
 return {db,one,all,run}
}
