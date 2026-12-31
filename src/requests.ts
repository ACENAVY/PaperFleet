// A request ID shares the card namespace only when the request opens a new question.
export type RequestKind = '登记说法'|'申请澄清'|'补充证据'|'更正说法'|'复核说法'
export type CheckResult = '直接反证'|'原帖有据'|'证据不足'
export interface RequestData {
  kind: RequestKind
  paper:string; paperUrl:string; claim:string; evidence:string; note:string
  cardId?:string; topicId?:string; version?:string
  platform?:string; account?:string; profileUrl?:string; url?:string; date?:string
  statementId?:string; result?:CheckResult; independentlyChecked?:boolean; noConflict?:boolean
  claimType?:'事实断言'|'提问'|'观点或转述'
  correction?:'公开更正'|'请求复议'
}
export type Intake=RequestData & {id:string}
const incoming=import.meta.glob<RequestData>('../data/requests/*.json',{eager:true,import:'default'})
export const requests:Intake[]=Object.entries(incoming).map(([file,row])=>({
  ...row,id:'request-'+file.split('/').pop()!.slice(0,-5),
}))
