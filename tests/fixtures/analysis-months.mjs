// Intentionally fixed test inputs, never served by the production application.
const fetchedAt='2025-11-03T00:00:00Z';
const provenance={fetchedAt,url:'https://example.test/metric.json',sha256:null};
const point=(month,value)=>({month,value,flags:[]});
export const analysisFixture={
  schemaVersion:1,fetchedAt,
  metrics:[{id:'openrank',label:'OpenRank'},{id:'stars',label:'新增 Star'}],
  repositories:[
    {key:'github:fixture',platform:'github',path:'example/sparse',name:'sparse',metaUpdatedAt:null,metrics:{
      openrank:{status:'ok',latestMonth:'2025-10',points:[point('2025-05',2),point('2025-06',0),point('2025-10',4)],provenance},
    }},
    {key:'gitlab:fixture',platform:'gitlab',path:'example/gitlab-fixture',name:'gitlab-fixture',metaUpdatedAt:null,metrics:{
      stars:{status:'not_exported',latestMonth:null,points:[],provenance:{...provenance,httpStatus:404}},
    }},
  ],
};
