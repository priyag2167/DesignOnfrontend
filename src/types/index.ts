export interface User {
  id: string;
  name: string;
  email: string;
  roles: string[];
  permissions: string[];
}
export interface Client {
  id: string;
  name: string;
  address: string;
  contactName: string;
  email: string;
  phone: string;
  addressLine2?: string | null;
  city?: string | null;
  stateRegion?: string | null;
  postalCode?: string | null;
  countryCode?: string | null;
  isActive: boolean;
  createdAt: string;
}
export interface Project {
  draftClient?: boolean;
  id: string;
  number: string;
  name: string;
  clientId: string;
  clientName?: string;
  client?: Client;
  siteAddress: string;
  buildingUse: string;
  stage: string;
  buildings: number;
  levels: number;
  area: number;
  dueDate: string;
  status: string;
  revision: number;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize?: number;
}
export interface Audit {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
  entityType: string;
  actorId: string;
  projectId?: string;
}
export interface Dashboard {
  totalProjects: number;
  newRfqs: number;
  pendingReviews: number;
  pendingApprovals: number;
  quotations: number;
  documents: number;
  recentProjects: Project[];
  activity: Audit[];
}
export interface Rfq {
  autoAnalysisNote?: string;
  id: string;
  projectId: string;
  projectName?: string;
  subject: string;
  sender: string;
  body: string;
  revision: number;
  receivedAt: string;
}
export interface Document {
  autoAnalysisNote?: string;
  archived: boolean;
  replacesId: string | null;
  jobs?: { id: string; status: string; attempts: number; error: string | null }[];
  id: string;
  projectId: string;
  projectName?: string;
  fileName: string;
  contentType: string;
  revision: string;
  drawingNumber: string;
  category: string;
  size: number;
  pageCount: number;
  status: string;
  reviewNote: string;
  pages?: { pageNumber: number; text: string }[];
}
export interface Fact {
  id: string;
  field: string;
  value: string;
  originalValue: string;
  documentId: string | null;
  page: number | null;
  status: string;
  reviewReason: string;
  source: string;
  confidence: number | null;
}
export interface QuantityCalculation {
  unitQuantity: number;
  instances: number;
  floors: number;
  zone: string;
  kind: 'Direct' | 'Typical rooms' | 'Repeated floors' | 'Referenced area' | 'Manual';
  reference: string;
  complete: boolean;
}
export interface Takeoff {
  rfqId?: string | null;
  sourceReference?: string;
  calculation?: QuantityCalculation | null;
  calculationSummary?: string;
  calculationJson?: string;
  id: string;
  building: string;
  level: string;
  category: string;
  quantity: number;
  unit: string;
  documentId: string | null;
  page: number | null;
  assumption: string;
  confirmed: boolean;
  markerX: number | null;
  markerY: number | null;
}
export interface Scope {
  id: string;
  description: string;
  disposition: string;
  resource: string;
  revitHours: number;
  autoCadHours: number;
  fixedFee: number;
  confirmed: boolean;
  assumption: string;
}
export interface RateCard {
  id: string;
  name: string;
  version: number;
  currency: string;
  gstPercent: number;
  marginPercent: number;
  contingencyPercent: number;
  minimumFee: number;
  approved: boolean;
  items: { resource: string; hourlyRate: number }[];
}
export interface PriceLine {
  quantity?: number | null;
  unit?: string | null;
  unitPrice?: number | null;
  description: string;
  resource: string;
  disposition: string;
  hours: number;
  rate: number;
  fixedFee: number;
  amount: number;
}
export interface PlatformPrice {
  commercialAdjustment?: number;
  adjustmentReason?: string;
  platform: string;
  lines: PriceLine[];
  hours: number;
  labour: number;
  fixed: number;
  contingency: number;
  margin: number;
  minimumAdjustment: number;
  subtotal: number;
  gst: number;
  total: number;
  optionalSubtotal: number;
}
export interface PricingResult {
  currency: string;
  rateCardVersion: number;
  projectRevision: number;
  gstPercent: number;
  marginPercent: number;
  contingencyPercent: number;
  minimumFee: number;
  revit: PlatformPrice;
  autoCad: PlatformPrice;
  confidence: string;
}
export interface Calculation {
  id?: string;
  stale?: boolean;
  result?: PricingResult;
  manualEstimateRequired?: boolean;
}
export interface Quote {
  createdBy?: string;
  id: string;
  projectId: string;
  projectName?: string;
  number: string;
  revision: number;
  status: string;
  recipient: string;
  subject: string;
  message: string;
  terms: string;
  validUntil: string;
  version: string;
  revitTotal?: number;
  autoCadTotal?: number;
  contentHash: string;
  pdfHash: string;
  approvedHash?: string;
  snapshot: {
    company: string;
    project: string;
    client: string;
    siteAddress: string;
    pricing: PricingResult;
    scope: string[];
    facts: string[];
    documents: string[];
    takeoff: string[];
    templateVersion: string;
    layout?: string;
    overview?: string;
    issueDate?: string;
    contact?: string;
    letter?: import('../components/quotations/QuotationLetterFields').QuotationLetter | null;
    quantities?:
      | {
          number: number;
          item: string;
          quantity: number;
          unit: string;
          building: string;
          level: string;
          source: string;
        }[]
      | null;
  };
  approvals: { id: string; decision: string; reason: string; createdAt: string }[];
}
export interface Historical {
  systems: string;
  deliverables: string;
  complexity: string;
  basements: number;
  finalInvoice: number | null;
  actualCost: number | null;
  reviewNotes: string;
  sourceDocumentId: string | null;
  id: string;
  reference: string;
  revision: number;
  projectName: string;
  buildingUse: string;
  platform: string;
  year: number;
  originalFee: number;
  currency: string;
  area: number;
  levels: number;
  outcome: string;
  scope: string;
  sourceReference: string;
  actualHours: number | null;
  reviewed: boolean;
}
export interface Settings {
  company: string;
  currency: string;
  manualReview: boolean;
  emailMode: string;
  demoData: boolean;
  templateVersion: string;
  maxUploadMb: number;
  environment: string;
  scanningConfigured: boolean;
}
