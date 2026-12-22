import * as calculator from '../services/calculator.service.js';

export async function prepareForm(req, res, next) {
  req.formView = 'calculator';
  res.locals.result = null;
  res.locals.history = await calculator.recent();
  next();
}

export async function page(req, res) {
  const values = calculator.pickInput(req.query);
  let result = null;
  if (calculator.isSubmitted(req.query)) {
    ({ result } = await calculator.calculate(req.query, { save: true }));
  }
  res.render('calculator', {
    title: 'Calculator',
    values: { memberType: 'guest', projector: 'no', ...values },
    result,
    history: await calculator.recent(),
  });
}

export async function api(req, res) {
  const { input, result } = await calculator.calculate(req.query);
  res.json({ input, result, calculatedAt: new Date().toISOString() });
}
