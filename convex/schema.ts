import {defineSchema,defineTable} from 'convex/server';
import {v} from 'convex/values';
export const status=v.union(v.literal('pending'),v.literal('approved'),v.literal('declined'),v.literal('returned'),v.literal('withdrawn'));
export default defineSchema({
  tools:defineTable({owner:v.string(),name:v.string(),category:v.string(),condition:v.string(),description:v.string(),removed:v.boolean()}).index('by_owner',['owner']),
  loans:defineTable({tool:v.id('tools'),owner:v.string(),borrower:v.string(),start:v.string(),end:v.string(),status}).index('by_tool',['tool']).index('by_owner',['owner']).index('by_borrower',['borrower']).index('by_status_end',['status','end']),
  trusted:defineTable({subject:v.string()}).index('by_subject',['subject']),
  events:defineTable({loan:v.id('loans'),recipient:v.string(),status:v.string(),attempt:v.number(),delivery:v.union(v.literal('pending'),v.literal('sent'),v.literal('failed'))}).index('by_loan',['loan']),
  activity:defineTable({loan:v.id('loans'),key:v.string(),kind:v.string(),at:v.number()}).index('by_key',['key']).index('by_loan',['loan']),
});
