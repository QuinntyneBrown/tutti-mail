import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { LabelStore } from '../core/labels';
import { Ui } from '../core/ui';
import { Dialog } from '../dialog/dialog';
import { Icon } from '../icon/icon';

/** Puts the person's labels on what is selected, or takes them off. */
@Component({
  selector: 'div[appLabelDialog]',
  imports: [Dialog, Icon],
  templateUrl: './label-dialog.html',
  styleUrl: './label-dialog.scss',
  encapsulation: ViewEncapsulation.None,
})
export class LabelDialog {
  readonly ui = inject(Ui);
  readonly labels = inject(LabelStore);
  private readonly targets = computed(() => this.ui.targets());

  state(id: string): 'true' | 'mixed' | 'false' {
    const rows = this.targets();
    const having = rows.filter((row) => row.labels.includes(id)).length;
    return !having ? 'false' : having === rows.length ? 'true' : 'mixed';
  }

  toggle(id: string): void {
    void this.ui.act(this.state(id) === 'true' ? 'removeLabel' : 'addLabel', this.targets(), id);
    this.ui.overlay.set(null);
  }

  manage(): void {
    this.ui.overlay.set(null);
    this.ui.go('/labels');
  }
}
