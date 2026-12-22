import { quotationLayout } from '../../services/quotationLayouts';
import './quotation-templates.css';

export function QuotationLayoutPreview({ layout, company }: { layout?: string; company?: string }) {
  const design = quotationLayout(layout);
  if (design.id === 'designon')
    return (
      <div
        className="quotation-paper quotation-letter-preview"
        data-layout="designon"
        role="img"
        aria-label="Design On original quotation design preview"
      >
        <div aria-hidden="true">
          <img src="/designon-logo.png" alt="" />
          <strong className="letter-brand">DESIGN ON PTY LTD</strong>
          <small>
            ABN : 23547698104
            <br />
            Tel: 0414 450 350
            <br />
            Email: Pratik@designon.au
          </small>
          <p className="letter-red">Project</p>
          <p>Project name and address</p>
          <div className="letter-meta">
            Date <span>To</span>
            <span>Attention</span>
            <span>Ref No.</span>
          </div>
          <p className="letter-body">
            We are pleased to provide our quotation for the fire sprinkler system design.
          </p>
          <p>Inclusions:</p>
          <p>
            - x1 spatial stage drawing set
            <br />
            - x1 coordination drawing set
            <br />- x1 design certificate
          </p>
          <p>Exclusions:</p>
          <p>- Items outside the agreed scope</p>
          <div className="letter-meta">
            Price for complete fire system design <span>AutoCAD</span>
          </div>
          <p>
            Fire Sprinkler System Design <span className="letter-amount">—</span>
          </p>
          <p>This quote is valid for 30 days. GST excluded.</p>
          <p>
            Regards
            <br />
            Pratik Ogale
          </p>
        </div>
      </div>
    );
  return (
    <div
      className="quotation-paper"
      data-layout={design.id}
      role="img"
      aria-label={`${design.name} quotation design preview`}
    >
      <div aria-hidden="true">
        <div className="quotation-paper-brand">{company || 'Your business name'}</div>
        <div className="quotation-paper-cover">
          <span>PROFESSIONAL SERVICES / FEE PROPOSAL</span>
          <strong>
            Project title
            <br />
            Design services
          </strong>
          <small>Quotation reference · Revision · Issue date</small>
        </div>
        <div className="quotation-paper-meta">
          <span>
            PREPARED FOR
            <br />
            <b>Client name</b>
          </span>
          <span>
            PROJECT / VALIDITY
            <br />
            <b>Site address · Valid until</b>
          </span>
        </div>
        <div className="quotation-paper-lines">
          <i />
          <i />
          <i />
        </div>
        <div className="quotation-paper-fees">
          {['REVIT', 'AUTOCAD'].map((platform) => (
            <div key={platform}>
              <b>{platform}</b>
              <strong>—</strong>
              <small>Fee excl. GST</small>
              <hr />
              <small>Total incl. GST</small>
            </div>
          ))}
        </div>
        <div className="quotation-paper-section">01 &nbsp; SCOPE OF SERVICES</div>
        <div className="quotation-paper-table">
          <span>STATUS</span>
          <span>SERVICES & DELIVERABLES</span>
        </div>
        <div className="quotation-paper-lines">
          <i />
          <i />
        </div>
        <footer>
          QUOTATION <span>PAGE 1</span>
        </footer>
      </div>
    </div>
  );
}
