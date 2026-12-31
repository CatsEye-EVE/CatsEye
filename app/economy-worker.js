'use strict';
const v=self.location.search;
importScripts('mkt.js'+v,'economy.js'+v);
self.onmessage=({data})=>{
  const {kind,args}=data;
  if(kind==='build'){
    const [recipes,c,prices,adjusted]=args;
    self.postMessage(recipes.map(([id,row])=>self.WCEconomy.recipe(id,row,c,prices,adjusted)).filter(Boolean).sort((a,b)=>b.day-a.day||a.id-b.id));
  }else self.postMessage(self.WCEconomy[kind](...args));
};
