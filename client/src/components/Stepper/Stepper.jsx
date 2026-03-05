const STEP_ORDER = ['received', 'queued', 'processing', 'vectorizing', 'validated', 'failed'];

const STATUS_TO_STEP = {
  queued:                   'queued',
  processing:               'processing',
  complete:                 'vectorizing',
  vectorizing:              'vectorizing',
  validation_ready:         'validated',
  under_review:             'validated',
  accepted:                 'validated',
  accepted_with_conditions: 'validated',
  rejected:                 'validated',
  deviation_required:       'validated',
  failed:                   'failed',
  vectorize_failed:         'failed',
  queue_error:              'failed',
};

const STEP_LABELS = {
  received:    'Received',
  queued:      'Queued',
  processing:  'Extracting',
  vectorizing: 'Vectorizing',
  validated:   'Validated',
  failed:      'Error',
};

export default function Stepper({ status }) {
  const activeStep = STATUS_TO_STEP[status] || 'queued';
  const isError    = activeStep === 'failed';
  const activeIdx  = STEP_ORDER.indexOf(activeStep);

  return (
    <div className="stepper-card card">
      <ol className="stepper">
        {STEP_ORDER.map((step, idx) => {
          const isLast  = idx === STEP_ORDER.length - 1;
          const isErrorStep = step === 'failed';

          let cls = 'step';
          if (isErrorStep) {
            cls += ' step--error';
            if (isError) cls += ' active';
          } else if (!isError) {
            if (idx < activeIdx)       cls += ' done';
            else if (idx === activeIdx) cls += ' active';
          }

          return (
            <li key={step} className={cls} data-step={step}>
              <span className="step-dot" />
              <span className="step-label">{STEP_LABELS[step]}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
