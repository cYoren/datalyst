import type { Locale } from '../config';
import about from './about';
import cards from './cards';
import app from './app';
import auth from './auth';
import common from './common';
import conditions from './conditions';
import connect from './connect';
import dashboard from './dashboard';
import data from './data';
import docs from './docs';
import extension from './extension';
import faq from './faq';
import habits from './habits';
import lab from './lab';
import landing from './landing';
import legal from './legal';
import levels from './levels';
import medications from './medications';
import misc from './misc';
import native from './native';
import studiesSetup from './studies-setup';
import studiesParticipant from './studies-participant';
import onboarding from './onboarding';
import pro from './pro';
import settings from './settings';
import share from './share';
import type { AreaMessages, Messages } from './types';

const areas: AreaMessages[] = [
  common,
  app,
  auth,
  landing,
  faq,
  legal,
  dashboard,
  data,
  lab,
  settings,
  habits,
  levels,
  medications,
  onboarding,
  pro,
  about,
  conditions,
  share,
  connect,
  extension,
  cards,
  docs,
  misc,
  native,
  studiesSetup,
  studiesParticipant,
];

function merge(locale: keyof AreaMessages): Messages {
  return Object.assign({}, ...areas.map((area) => area[locale]));
}

export const en: Messages = merge('en');
export const ptBR: Messages = merge('pt-BR');

export const messages: Record<Locale, Messages> = {
  en,
  'pt-BR': ptBR,
};

export type { Messages } from './types';
