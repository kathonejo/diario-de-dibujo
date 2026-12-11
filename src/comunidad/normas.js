// Normas de uso: BORRADOR para que Katherine lo revise. Corto y cálido.
import { getLang } from '../i18n.js';

const IG = '<a href="https://www.instagram.com/diariodedibujoapp" target="_blank" rel="noopener noreferrer">Instagram</a>';
const X = '<a href="https://x.com/diariodedibujo" target="_blank" rel="noopener noreferrer">X</a>';

export const NORMAS = {
  es: {
    intro: 'El Diario de dibujo es un lugar para practicar todos los días y animarnos entre todes. Para que siga siendo un lugar lindo:',
    secciones: [
      ['Respeto ante todo', 'Tratá a las demás personas con cariño. Acá cada quien está aprendiendo a su ritmo; nada de burlas, acoso ni comentarios hirientes.'],
      ['Tu obra, tus referencias', 'Subí dibujos hechos por vos. Si copiaste o te inspiraste en una referencia, contalo en la nota y nombrá a su autor o autora.'],
      ['Lo que no va', 'No se permite contenido de odio o discriminatorio, contenido sexual explícito, violencia gráfica, datos personales de otras personas ni spam.'],
      ['Invitación y moderación', 'Por ahora se entra solo con invitación, para poder cuidar la comunidad. Katherine puede ocultar dibujos, revocar invitaciones o suspender cuentas que no respeten estas normas.'],
      ['Qué guardamos', 'Tu nombre o apodo, tu color, tu zona horaria, los dibujos que subís con su fecha, los pinceles que usaste y tus logros. No pedimos mail ni contraseña: tu sesión vive en este navegador. Los dibujos que subís son públicos en el álbum del día y en la comunidad.'],
      ['Si querés que quitemos algo', `Escribinos por ${IG} o ${X} y lo sacamos: un dibujo tuyo, tu cuenta completa, o algo que te incomode.`],
    ],
    cierre: 'Gracias por dibujar con nosotres. ✏️',
  },
  en: {
    intro: 'The Drawing Diary is a place to practice every day and cheer each other on. To keep it a lovely place:',
    secciones: [
      ['Respect first', 'Treat other people kindly. Everyone here is learning at their own pace; no mocking, harassment or hurtful comments.'],
      ['Your work, your references', 'Upload drawings you made yourself. If you copied or were inspired by a reference, say so in the note and credit its author.'],
      ['What’s not allowed', 'No hateful or discriminatory content, explicit sexual content, graphic violence, other people’s personal data or spam.'],
      ['Invitations and moderation', 'For now joining is by invitation only, so we can look after the community. Katherine may hide drawings, revoke invitations or suspend accounts that don’t follow these rules.'],
      ['What we store', 'Your name or nickname, your color, your time zone, the drawings you upload with their date, the brushes you used and your achievements. We don’t ask for email or a password: your session lives in this browser. Drawings you upload are public in the day’s album and in the community.'],
      ['If you want something removed', `Message us on ${IG} or ${X} and we’ll take it down: a drawing of yours, your whole account, or anything that makes you uncomfortable.`],
    ],
    cierre: 'Thanks for drawing with us. ✏️',
  },
  pt: {
    intro: 'O Diário de desenho é um lugar para praticar todos os dias e animar umas às outras pessoas. Para que continue sendo um lugar bonito:',
    secciones: [
      ['Respeito acima de tudo', 'Trate as outras pessoas com carinho. Aqui cada pessoa está aprendendo no seu ritmo; nada de deboche, assédio ou comentários que machuquem.'],
      ['Sua obra, suas referências', 'Envie desenhos feitos por você. Se copiou ou se inspirou numa referência, conte na nota e cite quem fez.'],
      ['O que não pode', 'Não é permitido conteúdo de ódio ou discriminatório, conteúdo sexual explícito, violência gráfica, dados pessoais de outras pessoas nem spam.'],
      ['Convite e moderação', 'Por enquanto só se entra com convite, para podermos cuidar da comunidade. A Katherine pode ocultar desenhos, revogar convites ou suspender contas que não respeitem estas regras.'],
      ['O que guardamos', 'Seu nome ou apelido, sua cor, seu fuso horário, os desenhos que você envia com a data, os pincéis que usou e suas conquistas. Não pedimos e-mail nem senha: sua sessão fica neste navegador. Os desenhos enviados são públicos no álbum do dia e na comunidade.'],
      ['Se quiser que tiremos algo', `Fale com a gente pelo ${IG} ou ${X} e tiramos: um desenho seu, sua conta inteira, ou algo que te incomode.`],
    ],
    cierre: 'Obrigado por desenhar com a gente. ✏️',
  },
};
export const normas = (lang = getLang()) => NORMAS[lang] || NORMAS.es;
