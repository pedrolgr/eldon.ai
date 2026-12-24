import { findAllowedActions } from './permissions';
import { DEFAULT_RULES, findStepsError, pickStep, type Step } from './rules';

const step = (action: Step['action'], minutes?: number): Step => ({
  action,
  durationSeconds: minutes ? minutes * 60 : null,
});
const DAY = 24 * 60;

describe('Escada de punições', () => {
  it('aceita a escada inicial e durações digitadas livremente', () => {
    expect(findStepsError(DEFAULT_RULES.steps)).toBeNull();
    expect(
      findStepsError([
        step('ALERT'),
        step('VOICE_MUTE', 7),
        step('KICK'),
        step('TEMP_BAN', 3 * DAY),
        step('TEMP_BAN', 10 * DAY),
        step('BAN'),
      ]),
    ).toBeNull();
  });

  it.each([
    ['seguidas', [step('ALERT'), step('KICK'), step('KICK')]],
    ['na volta ao começo', [step('KICK'), step('ALERT'), step('KICK')]],
    ['repetindo a única etapa', [step('KICK')]],
  ])('não deixa expulsar duas vezes %s', (_, steps) => {
    expect(findStepsError(steps)).toMatch('duas vezes seguidas');
  });

  it.each([
    ['sem duração', [step('VOICE_MUTE')]],
    ['com menos de 1 minuto', [{ ...step('TIMEOUT'), durationSeconds: 59 }]],
    ['acima do limite do Discord', [step('TIMEOUT', 28 * DAY + 1)]],
    ['com duração no que não tem prazo', [step('BAN', 10)]],
    ['com etapa depois do banimento', [step('BAN'), step('ALERT')]],
    [
      'com expulsão por tempo que não aumenta',
      [step('TEMP_BAN', DAY), step('TEMP_BAN', DAY)],
    ],
  ])('recusa escada %s', (_, steps) => {
    expect(findStepsError(steps)).not.toBeNull();
  });

  it('repete a última etapa e recomeça quando ela é expulsão', () => {
    const pick = (steps: Step[]) =>
      [1, 2, 3, 4, 5].map((n) => pickStep(steps, n).action);

    expect(pick([step('ALERT'), step('VOICE_MUTE', 5)])).toEqual([
      'ALERT',
      'VOICE_MUTE',
      'VOICE_MUTE',
      'VOICE_MUTE',
      'VOICE_MUTE',
    ]);
    expect(pick([step('ALERT'), step('KICK')])).toEqual([
      'ALERT',
      'KICK',
      'ALERT',
      'KICK',
      'ALERT',
    ]);
  });
});

it('traduz as permissões do Discord em punições permitidas', () => {
  expect(findAllowedActions('32')).toEqual(['ALERT']);
  expect(findAllowedActions(String(32n | 2n | (1n << 40n)))).toEqual([
    'ALERT',
    'TIMEOUT',
    'KICK',
  ]);
  expect(findAllowedActions('8')).toHaveLength(7);
});
