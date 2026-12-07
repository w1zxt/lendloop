export const categories = ['Power tools','Garden','Kitchen','Camping','Other'] as const;
export type Status='pending'|'approved'|'declined'|'returned'|'withdrawn';
export function validDay(value:string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value+'T00:00:00Z')) && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
export function checkDates(start:string,end:string,today:string) {
  if(!validDay(start)||!validDay(end)||start<today||end<start||Date.parse(end)-Date.parse(start)>90*86400000)throw Error('Choose a valid date range (up to 91 days)');
}
export function overlaps(a:string,b:string,c:string,d:string){return a<=d&&c<=b}
export function nextStatus(status:Status,action:string,actor:'owner'|'borrower'|'other'):Status {
  if(status==='pending'&&actor==='owner'&&(action==='approved'||action==='declined'))return action;
  if(status==='pending'&&actor==='borrower'&&action==='withdrawn')return 'withdrawn';
  if(status==='approved'&&actor==='owner'&&action==='returned')return 'returned';
  throw Error('Forbidden transition');
}
export function canManage(owner:string,subject:string,admin:boolean,operation:'edit'|'delete'){
  return owner===subject||(admin&&operation==='delete');
}
