// Synthetic v2 export. Relative times keep the sample usable in browser tests.
module.exports = function fixture(now) {
  const stamp = h => new Date(now + h * 3600000).toISOString();
  const systems = [[30000142,'Jita'],[31001333,'J170376'],[30002187,'Amarr']].map(([eveSystemId,name],i) =>
    ({ id:'s'+i, eveSystemId, name, position:{x:100*i,y:0}, notes:'private-test-marker' }));
  const connections = ['X702','D845'].map((type,i) => ({
    id:'c'+i, type, sourceId:'s'+i, targetId:'s'+(i+1), connectionType:'standard',
    size:'large', massUsed:0, timeStatus:'fresh', massStatus:'stable', broken:false, brokenAt:null,
    eolAt:null, lifetimeExpiresAt:stamp(18), createdAt:stamp(-1), sourceSignatureId:null, targetSignatureId:null
  }));
  return { format:'nexum-map',version:2,exportedAt:stamp(0),name:'Synthetic',
    systems,connections,signatures:[],anomalies:[],structures:[{name:'private-test-marker'}] };
};
