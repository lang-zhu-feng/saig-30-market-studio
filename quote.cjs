'use strict'
// 清单只传商品序号和数量，每次引用当前版店铺价格。
module.exports=(s,items,check)=>{
 check(Array.isArray(items)&&items.length<=s.products.length,'请检查商品清单。')
 const seen=new Set(),rows=[];let total=0
 for(const pair of items){
   check(Array.isArray(pair)&&pair.length===2,'请检查商品和数量。')
   const [i,n]=pair,p=s.products[i-1]
   check(p&&Number.isInteger(i)&&!seen.has(i)&&Number.isInteger(n)&&n>=1&&n<=999,'商品不能重复，数量应为 1 至 999 的整数。')
   seen.add(i);total+=p.fen*n
   rows.push({i,n,name:p.name,unit:p.unit,price:p.amount,subtotal:(p.fen*n/100).toFixed(2)})
 }
 return {items,rows,total,amount:(total/100).toFixed(2)}
}
