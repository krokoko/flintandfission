//! Refunds use the same quote in the command bar and at execution.
use super::*;
use engineering::{LODGE_TIMBER, RETROFIT, Specialization};
use unit_research::price;

pub(super) use payments::partial;

#[derive(Clone, Copy)]
pub(super) enum Work {
    Construction,
    Retrofit,
    Epoch,
    Research,
}
impl Game {
    pub(super) fn cancellation(&self, b: &Site) -> Option<(Work, (i32, i32))> {
        let n = &self.nations[b.side];
        if !b.ready() {
            return Some((Work::Construction, b.refund()));
        }
        if b.works.remaining > 0 {
            let timber = if b.marksmen() {
                LODGE_TIMBER
            } else {
                b.next_design()?.timber
            };
            return Some((
                Work::Retrofit,
                partial((0, timber), b.works.remaining, RETROFIT),
            ));
        }
        if b.kind == 'v' && n.advancement > 0 {
            return Some((
                Work::Epoch,
                partial(cost('e', n.age), n.advancement, advancement_steps(n.age)),
            ));
        }
        let p = n.program.project.as_ref().filter(|p| p.center == b.id)?;
        let level = n.program.level(p.kind);
        Some((
            Work::Research,
            partial(
                price(unit_research::band(p.kind, level)),
                p.remaining,
                n.program.study_steps(p.kind, level),
            ),
        ))
    }
    pub(super) fn cancel_work(&mut self, side: usize, id: u32) -> bool {
        if self.result().is_some() {
            return false;
        }
        if let Some(yard) = self.sites.iter_mut().find(|b| {
            b.side == side
                && b.kind == 'D'
                && b.queue.front().is_some_and(|j| j.veteran == Some(id))
        }) {
            let drill = yard.queue.pop_front().unwrap();
            let (food, wood) = partial(cost('U', 0), drill.remaining, duration('U'));
            self.nations[side].change(Resource::Food, food);
            self.nations[side].change(Resource::Timber, wood);
            return true;
        }
        let Some(i) = self.sites.iter().position(|b| b.id == id && b.side == side) else {
            return false;
        };
        let Some((work, (food, wood))) = self.cancellation(&self.sites[i]) else {
            return false;
        };
        match work {
            Work::Construction => return self.cancel_foundation(side, id),
            Work::Epoch => {
                let n = &mut self.nations[side];
                if !payments::stop_epoch(&mut n.advancement, n.age, (food, wood)) {
                    return false;
                }
            }
            Work::Research => self.nations[side].program.project = None,
            Work::Retrofit => {
                let b = &mut self.sites[i];
                b.works.remaining = 0;
                b.works.branch = Specialization::Standard;
                for w in &mut self.workers {
                    if w.job == Job::Build(id) {
                        w.stop_job()
                    }
                }
                self.update_profiles();
            }
        }
        self.nations[side].change(Resource::Food, food);
        self.nations[side].change(Resource::Timber, wood);
        true
    }
}
