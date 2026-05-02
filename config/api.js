//const rootUrl = 'http://127.0.0.1:8000/Maintenance2';
//const rootUrl = 'http://192.168.99.154:8000/Maintenance';
const rootUrl = 'https://www.baoyoung.cn/Maintenance2';
module.exports = {
  LogAPI: rootUrl + "/login/",
  VertifyCodeAPI:rootUrl+"/vertifycode/",
  VertifyTokenAPI:rootUrl+"/vertifytoken/",
  DamageInfoAPI:rootUrl+"/damageinfo/",
  GetuploadPicUrl:rootUrl+"/get-cos-upload-url/",
  DeleteCosFile:rootUrl+"/delete_cos_file/",
  PicAI:rootUrl+"/PicAI/",
  PicAI2:rootUrl+"/PicAI2/",
  SaveDamageInfo:rootUrl+'/savedamageinfo/',
  SaveDisposeInfo:rootUrl+'/savedisposeinfo/',
  RetrieveInfo:rootUrl+'/retriveinfo/',
  checkinfo:rootUrl+'/checkinfo/',
  deleteToken:rootUrl+'/deleteToken/',
  ClockinSpotAPI:rootUrl+'/clockin-spots/',
  CreateClockinRecord:rootUrl+'/clockin-records/',
  DisposeClockinRecord:rootUrl+'/dispose-clockin-records/'
}