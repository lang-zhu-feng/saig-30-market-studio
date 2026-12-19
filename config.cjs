'use strict'
const path=require('node:path')
const host=process.env.BIND||'127.0.0.1'
const port=Number(process.env.PORT||8630)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT 应为 1–65535 的整数。')
if(!['127.0.0.1','0.0.0.0'].includes(host))throw Error('BIND 请选 127.0.0.1（本机）或 0.0.0.0（可信局域网）。')
const dataFile=path.resolve(__dirname,process.env.DB||path.join(process.env.DATA_DIR||'.','data.sqlite'))
module.exports={host,port,dataFile,python:process.env.PYTHON_EXE||'python',release:'09'}
