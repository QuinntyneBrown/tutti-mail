import { Component, input, output } from '@angular/core';

/** The component that the helpers' own tests render. */
@Component({ selector: 'tm-probe', templateUrl: './probe.html', styleUrl: './probe.scss' })
export class Probe {
  readonly label = input('');
  readonly chosen = output<string>();
}
