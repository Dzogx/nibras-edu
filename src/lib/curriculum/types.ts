/** مرشح وحدة تعلمية مستخرج من وثيقة */
export interface UnitCandidate {
  id: string;
  title: string;
  /** السطر التالي في الوثيقة — سياق للمراجعة */
  context: string;
  domain?: string;
  checked: boolean;
}
