import test from 'node:test'
import assert from 'node:assert/strict'
import {empty,validate,fresh} from '../src/data.ts'
import {purchase,split,saleCopy} from '../src/market.ts'
test("simulated licence survives unlisting without duplicating a sale",()=>{
 const p={...empty(),club:"private",team:"private",coach:"private",review:"private",blocks:[{min:10,note:"private"}]}
 const copy=saleCopy(p)
 assert.ok(!JSON.stringify(copy).includes("private"))
 assert.notEqual(copy.id,p.id)
 const items=[{id:"a",title:"A",price:499,author:"Demo",summary:"Series",plans:[copy],purchased:false,published:true}]
 const bought=purchase(items,"a")
 assert.equal(bought[0].purchased,true)
 assert.equal(purchase(bought,"a"),bought)
 assert.equal(items[0].purchased,false)
 items[0].published=false
 assert.equal(purchase(items,"a"),items)
 bought[0].published=false
 assert.ok(validate({...fresh(),market:bought}).market?.[0].purchased)
 assert.deepEqual(split(499),{net:42415,fee:7485,gross:49900})
 assert.throws(()=>split(0))
 assert.throws(()=>split(12.34))
})
